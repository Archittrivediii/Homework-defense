import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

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


def score(verdict="consistent", ev="dictionary", sub="counts.get(w, 0)", fu="Why get?"):
    return {"verdict": verdict, "evidence_from_answer": ev,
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
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def session(client):
    r = client.post("/sessions", json={"student_name": "Asha", "submission_text": DEMO_ASSIGNMENT})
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
