import base64
import json

import httpx
import pytest

from app.demo import DEMO_ASSIGNMENT
from app.services.transcribe import (
    TranscribeError,
    WisprTranscriber,
    check_wav,
    classify_source,
    dictionary_from,
)

from .conftest import make_wav


def transcribe(client, session, i=0, wav=None, lang="auto"):
    q = session["questions"][i]
    return client.post(
        f"/sessions/{session['session_id']}/questions/{q['id']}/transcribe?lang={lang}",
        content=make_wav() if wav is None else wav,
        headers={"Content-Type": "audio/wav"},
    )


def answer(client, session, i, text):
    q = session["questions"][i]
    return client.post(
        f"/sessions/{session['session_id']}/answers",
        json={"question_id": q["id"], "answer_text": text, "first_word_ms": 500, "total_ms": 9000},
    )


def report_answer(client, session, i):
    return client.get(f"/sessions/{session['session_id']}/report").json()["answers"][i]


# ------------------------------------------------------------ Wispr client


def test_wispr_request_matches_api_docs():
    seen = {}

    def handler(req: httpx.Request):
        seen["url"] = str(req.url)
        seen["auth"] = req.headers["authorization"]
        seen["body"] = json.loads(req.content)
        return httpx.Response(200, json={"id": "x", "text": " Maine dictionary use kiya ", "detected_language": "hi", "total_time": 400})

    w = WisprTranscriber("fl-test", "https://wispr.test/api/v1/dash", httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    wav = make_wav(2)
    import asyncio

    r = asyncio.run(w.transcribe(wav, ["counts.get", "top_words"], ["hi"]))
    assert seen["url"] == "https://wispr.test/api/v1/dash/api"
    assert seen["auth"] == "Bearer fl-test"
    assert base64.b64decode(seen["body"]["audio"]) == wav
    assert seen["body"]["language"] == ["hi"]
    assert seen["body"]["context"]["dictionary_context"] == ["counts.get", "top_words"]
    assert seen["body"]["context"]["app"]["type"] == "other"
    assert (r.text, r.engine, r.detected_language, r.audio_ms) == ("Maine dictionary use kiya", "wispr", "hi", 2000)


def test_wispr_autodetect_omits_language():
    seen = {}

    def handler(req):
        seen["body"] = json.loads(req.content)
        return httpx.Response(200, json={"text": "ok"})

    import asyncio

    w = WisprTranscriber("k", "https://w.test", httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    asyncio.run(w.transcribe(make_wav(), [], None))
    assert "language" not in seen["body"]


@pytest.mark.parametrize("status,retryable", [(401, False), (500, True), (413, False)])
def test_wispr_errors_are_clean(status, retryable):
    import asyncio

    w = WisprTranscriber("k", "https://w.test", httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(status, json={"detail": "x"}))))
    with pytest.raises(TranscribeError) as e:
        asyncio.run(w.transcribe(make_wav(), [], None))
    assert e.value.retryable is retryable
    assert "fl-" not in str(e.value) and "Bearer" not in str(e.value)


# ------------------------------------------------------------------ audio


def test_wav_checks():
    assert check_wav(make_wav(3)) == 3000
    with pytest.raises(TranscribeError):
        check_wav(b"not a wav at all")
    with pytest.raises(TranscribeError):
        check_wav(make_wav(rate=44100))
    with pytest.raises(TranscribeError):
        check_wav(make_wav(channels=2))
    with pytest.raises(TranscribeError):
        check_wav(make_wav(60))


def test_dictionary_has_code_terms_and_names():
    d = dictionary_from(DEMO_ASSIGNMENT)
    assert "top_words" in d and "counts.get" in d and "string.punctuation" in d
    d2 = dictionary_from("My friend Kabir has diabetes. The school app is used.")
    assert "Kabir" in d2 and "The" not in d2


@pytest.mark.parametrize(
    "answer,transcripts,expected",
    [
        ("I used a dictionary because lookup is fast", ["I used a dictionary because look up is fast."], "spoken"),
        ("I used a dictionary because lookup is fast and get returns zero for new words so no KeyError",
         ["I used a dictionary because lookup is fast"], "spoken_edited"),
        ("A hash map gives O(1) access which is optimal for frequency counting", ["um I don't know"], "typed"),
        ("anything at all", [], "typed"),
        ("", ["spoken"], None),
    ],
)
def test_classify_source(answer, transcripts, expected):
    assert classify_source(answer, transcripts) == expected


# ---------------------------------------------------------------- endpoint


def test_transcribe_then_answer_is_marked_spoken(client, session, stt):
    stt.texts = ["I used a dictionary so lookup is fast"]
    r = transcribe(client, session, lang="hi")
    assert r.status_code == 200
    assert r.json()["text"] == "I used a dictionary so lookup is fast"
    assert r.json()["engine"] == "wispr"
    assert stt.calls[0][2] == ["hi"]
    assert "counts.get" in stt.calls[0][1]  # submission vocabulary sent to Wispr

    answer(client, session, 0, "I used a dictionary so lookup is fast")
    a = report_answer(client, session, 0)
    assert (a["input_source"], a["transcriber"], a["detected_language"]) == ("spoken", "wispr", "en")


def test_two_recordings_are_joined(client, session, stt):
    stt.texts = ["I used a dictionary", "because lookup is fast"]
    transcribe(client, session)
    transcribe(client, session)
    answer(client, session, 0, "I used a dictionary because lookup is fast")
    assert report_answer(client, session, 0)["input_source"] == "spoken"


def test_pasted_answer_is_marked_typed(client, session, stt):
    stt.texts = ["umm I am not sure"]
    transcribe(client, session)
    answer(client, session, 0, "Dictionaries provide O(1) average-case lookup, making them optimal for counting.")
    a = report_answer(client, session, 0)
    assert a["input_source"] == "typed" and a["transcriber"] is None


def test_no_recording_is_typed(client, session):
    answer(client, session, 0, "typed without the mic at all here")
    assert report_answer(client, session, 0)["input_source"] == "typed"


def test_transcribe_rejects_bad_audio(client, session):
    assert transcribe(client, session, wav=b"RIFFjunk").status_code == 400
    assert transcribe(client, session, wav=make_wav(rate=48000)).status_code == 400
    assert transcribe(client, session, wav=b"").status_code == 400
    assert transcribe(client, session, lang="fr").status_code == 422


def test_transcribe_after_scored_is_409(client, session):
    answer(client, session, 0, "I used a dictionary so lookup is fast")
    assert transcribe(client, session).status_code == 409


def test_transcribe_failure_is_retryable(client, session, stt):
    stt.texts = [TranscribeError("Wispr Flow took too long. Please try again.")]
    r = transcribe(client, session)
    assert r.status_code == 502 and r.json()["retryable"] is True
    assert transcribe(client, session).status_code == 200


def test_session_start_warms_up_wispr(client, stt):
    client.post("/sessions", json={"student_name": "A", "submission_text": DEMO_ASSIGNMENT, "assignment_code": client.code})
    assert stt.warmed == 1


def test_deleting_session_removes_transcripts(client, session):
    transcribe(client, session)
    assert client.delete(f"/sessions/{session['session_id']}").status_code == 204


def test_config_endpoint_names_engine(client):
    assert client.get("/config").json()["transcriber"] in ("wispr", "gemini", "none")
