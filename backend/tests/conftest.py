import json
import time
from dataclasses import replace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app import auth
from app.db import Base, get_db, make_engine
from app.demo import DEMO_ASSIGNMENT
from app.main import app
from app.routers import sessions as sessions_router
from app.schemas import GeminiQuestions
from app.services.gemini import GeminiService, get_gemini
from app.services.transcribe import TranscriptResult, check_wav, get_transcriber

GOOD_QUESTIONS = {
    "questions": [
        {"type": "why_this_choice", "quoted_reference": "counts.get(w, 0)",
         "text": "Why did you use counts.get(w, 0) here?"},
        {"type": "counterfactual", "quoted_reference": "len(w) < 3",
         "text": "What changes if you remove the len(w) < 3 check?"},
        {"type": "modify", "quoted_reference": "reverse=True",
         "text": "How would you change reverse=True to get the least common words?"},
        {"type": "other", "quoted_reference": "def clean(word):",
         "text": "What does clean do to the word Hello with a comma?"},
    ]
}


def score(verdict="consistent", ev="dictionary", sub="counts.get(w, 0)", fu="Why get?",
          lang="en", english="", ev_en=""):
    return {"verdict": verdict, "answer_language": lang, "answer_in_english": english,
            "evidence_from_answer": ev, "evidence_from_answer_en": ev_en or ev,
            "evidence_from_submission": sub, "follow_up_question": fu}


class FakeLLM:
    """Returns queued raw outputs: separate queues for question and scoring calls.
    An item may be a dict (serialized), a raw string, or an Exception to raise."""

    def __init__(self):
        self.questions: list = []
        self.scores: list = []
        self.calls: list[tuple[str, str]] = []

    async def __call__(self, system, prompt, schema, temperature):
        self.calls.append((schema.__name__, prompt))
        q = self.questions if schema is GeminiQuestions else self.scores
        item = q.pop(0) if q else (GOOD_QUESTIONS if schema is GeminiQuestions else score())
        if isinstance(item, Exception):
            raise item
        return item if isinstance(item, str) else json.dumps(item)


class FakeTranscriber:
    """Returns queued transcripts; records what it was called with."""

    name = "wispr"

    def __init__(self):
        self.texts: list = []
        self.calls: list[tuple[bytes, list[str], list[str] | None]] = []
        self.warmed = 0

    async def warm_up(self):
        self.warmed += 1

    async def transcribe(self, wav, dictionary, language):
        ms = check_wav(wav)
        self.calls.append((wav, dictionary, language))
        item = self.texts.pop(0) if self.texts else "spoken words"
        if isinstance(item, Exception):
            raise item
        return TranscriptResult(item, "wispr", "en", ms)


@pytest.fixture
def llm():
    return FakeLLM()


@pytest.fixture
def stt():
    return FakeTranscriber()


SUPABASE_URL = "https://test-project.supabase.co"
_SIGNING_KEY = ec.generate_private_key(ec.SECP256R1())
TEACHER_A = "11111111-1111-4111-8111-111111111111"
TEACHER_B = "22222222-2222-4222-8222-222222222222"


def make_token(sub=TEACHER_A, email="asha@school.test", name="Asha Rao", exp_in=3600, key=None,
               aud="authenticated", iss=f"{SUPABASE_URL}/auth/v1"):
    claims = {"sub": sub, "email": email, "aud": aud, "iss": iss, "role": "authenticated",
              "exp": int(time.time()) + exp_in, "user_metadata": {"full_name": name}}
    return jwt.encode(claims, key or _SIGNING_KEY, algorithm="ES256", headers={"kid": "test-kid"})


def auth_header(**kw) -> dict:
    return {"Authorization": f"Bearer {make_token(**kw)}"}


@pytest.fixture(autouse=True)
def fake_supabase_auth(monkeypatch):
    """Tokens are verified for real, against a test key instead of Supabase's JWKS."""
    monkeypatch.setattr(auth, "settings", replace(auth.settings, supabase_url=SUPABASE_URL))
    public = _SIGNING_KEY.public_key()
    monkeypatch.setattr(auth.jwks, "get", lambda kid: public if kid == "test-kid" else None)


@pytest.fixture
def client(llm, stt):
    engine = make_engine("sqlite://")
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def _db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_gemini] = lambda: GeminiService(llm)
    app.dependency_overrides[get_transcriber] = lambda: stt
    sessions_router.sessions_limiter.reset()
    sessions_router.answers_limiter.reset()
    sessions_router.transcribe_limiter.reset()
    # Signed in as teacher A by default; tests pass other headers to act as someone else.
    with TestClient(app, headers=auth_header()) as c:
        r = c.post("/assignments", json={"title": "Word frequency"})
        assert r.status_code == 201, r.text
        c.code = r.json()["code"]
        c.assignment_id = r.json()["id"]
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def session(client):
    r = client.post(
        "/sessions",
        json={"student_name": "Asha", "submission_text": DEMO_ASSIGNMENT, "assignment_code": client.code},
        headers={"Authorization": ""},  # students are not signed in
    )
    assert r.status_code == 200, r.text
    return r.json()


def make_wav(seconds: float = 1.0, rate: int = 16000, channels: int = 1, width: int = 2) -> bytes:
    import io
    import wave

    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(channels)
        w.setsampwidth(width)
        w.setframerate(rate)
        w.writeframes(b"\x00" * int(seconds * rate) * channels * width)
    return buf.getvalue()
