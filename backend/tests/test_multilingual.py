from .conftest import make_wav, score

TAMIL = "நான் dictionary பயன்படுத்தினேன் ஏனென்றால் ஒவ்வொரு வார்த்தையையும் வேகமாக கண்டுபிடிக்க முடியும்"
TAMIL_EN = "I used a dictionary because I can find each word quickly"


def answer(client, session, i, text):
    q = session["questions"][i]
    return client.post(f"/sessions/{session['session_id']}/answers",
                       json={"question_id": q["id"], "answer_text": text, "first_word_ms": 500, "total_ms": 9000})


def report_answer(client, session, i):
    return client.get(f"/sessions/{session['session_id']}/report").json()["answers"][i]


def test_tamil_answer_is_translated_for_the_teacher(client, session, llm):
    llm.scores = [score(lang="ta", english=TAMIL_EN, ev="ஒவ்வொரு வார்த்தையையும் வேகமாக", ev_en="each word quickly")]
    r = answer(client, session, 0, TAMIL).json()
    assert (r["answer_language"], r["answer_in_english"]) == ("ta", TAMIL_EN)
    assert r["needs_review"] is False  # evidence verified against the original Tamil

    a = report_answer(client, session, 0)
    assert a["answer_text"] == TAMIL  # original kept as answered
    assert a["answer_text_en"] == TAMIL_EN
    assert a["answer_language"] == "ta"
    assert a["evidence_from_answer_en"] == "each word quickly"


def test_english_answer_passes_through(client, session, llm):
    text = "I used a dictionary because lookup is fast"
    llm.scores = [score(lang="en", english="", ev="lookup is fast")]
    answer(client, session, 0, text)
    a = report_answer(client, session, 0)
    assert a["answer_language"] == "en" and a["answer_text_en"] == text
    assert a["evidence_from_answer_en"] == "lookup is fast"


def test_bad_language_code_is_dropped(client, session, llm):
    llm.scores = [score(lang="Tamil!!", english=TAMIL_EN, ev="வேகமாக")]
    answer(client, session, 0, TAMIL)
    assert report_answer(client, session, 0)["answer_language"] is None
    llm.scores = [score(lang="hi-IN", english="x", ev="dictionary")]
    answer(client, session, 1, "dictionary fast hai")
    assert report_answer(client, session, 1)["answer_language"] == "hi"


def test_evidence_must_come_from_original_words(client, session, llm):
    # Evidence given in English but the student spoke Tamil: not found in the answer.
    llm.scores = [score(lang="ta", english=TAMIL_EN, ev="find each word quickly")] * 2
    r = answer(client, session, 0, TAMIL).json()
    assert r["needs_review"] is True


def test_scoring_prompt_is_multilingual(client, session, llm):
    answer(client, session, 0, TAMIL)
    from app.prompts import SCORING_SYSTEM

    assert "ANY language" in SCORING_SYSTEM and "answer_in_english" in SCORING_SYSTEM


def test_transcribe_accepts_indian_languages(client, session, stt):
    q = session["questions"][0]
    url = f"/sessions/{session['session_id']}/questions/{q['id']}/transcribe"
    for lang in ("ta", "bn", "te", "mr", "auto"):
        assert client.post(f"{url}?lang={lang}", content=make_wav(), headers={"Content-Type": "audio/wav"}).status_code == 200
    assert stt.calls[0][2] == ["ta"] and stt.calls[-1][2] is None
    assert client.post(f"{url}?lang=xx", content=make_wav(), headers={"Content-Type": "audio/wav"}).status_code == 422
