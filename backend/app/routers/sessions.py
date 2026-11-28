import asyncio
import time
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import MAX_AUDIO_BYTES, settings
from ..db import get_db
from ..models import Answer, DefenseSession, Question, Transcript
from ..ratelimit import RateLimiter
from ..schemas import (
    AnswerIn,
    CreateSessionIn,
    CreateSessionOut,
    QuestionOut,
    ReportAnswer,
    ReportOut,
    ScoreOut,
    SessionSummary,
    TranscribeOut,
)
from ..services.gemini import GeminiService, get_gemini
from ..services.transcribe import (
    TranscribeError,
    classify_source,
    dictionary_from,
    get_transcriber,
)
from ..status import overall_status

router = APIRouter(prefix="/sessions", tags=["sessions"])

sessions_limiter = RateLimiter(settings.rate_limit_sessions_per_min)
answers_limiter = RateLimiter(settings.rate_limit_answers_per_min)
transcribe_limiter = RateLimiter(settings.rate_limit_transcribe_per_min)

LANGS = {"auto": None, "en": ["en"], "hi": ["hi"]}
_background: set[asyncio.Task] = set()


def _q_out(q: Question) -> QuestionOut:
    return QuestionOut(id=q.id, position=q.position, type=q.type, text=q.text)


def _get_session(db: Session, session_id: str) -> DefenseSession:
    try:
        uuid.UUID(session_id)  # Postgres rejects non-UUIDs with an error; make that a 404
    except ValueError:
        raise HTTPException(status_code=404, detail="Session not found") from None
    s = db.get(DefenseSession, session_id)
    if s is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return s


@router.post("", response_model=CreateSessionOut, dependencies=[Depends(sessions_limiter)])
async def create_session(
    body: CreateSessionIn,
    db: Session = Depends(get_db),
    gemini: GeminiService = Depends(get_gemini),
    transcriber=Depends(get_transcriber),
):
    # Warm up Wispr Flow while Gemini writes the questions, so the first answer is fast.
    task = asyncio.create_task(transcriber.warm_up())
    _background.add(task)
    task.add_done_callback(_background.discard)
    generated = await gemini.generate_questions(body.submission_text)
    s = DefenseSession(student_name=body.student_name, submission_text=body.submission_text)
    s.questions = [Question(position=g["position"], type=g["type"], text=g["text"]) for g in generated]
    db.add(s)
    db.commit()
    return CreateSessionOut(session_id=s.id, questions=[_q_out(q) for q in s.questions])


@router.post(
    "/{session_id}/questions/{question_id}/transcribe",
    response_model=TranscribeOut,
    dependencies=[Depends(transcribe_limiter)],
)
async def transcribe_answer(
    session_id: str,
    question_id: str,
    request: Request,
    lang: str = Query("auto", pattern="^(auto|en|hi)$"),
    db: Session = Depends(get_db),
    transcriber=Depends(get_transcriber),
):
    """Body: raw 16 kHz mono 16-bit WAV of the student speaking. Audio is not stored."""
    s = _get_session(db, session_id)
    q = next((q for q in s.questions if q.id == question_id), None)
    if q is None:
        raise HTTPException(status_code=404, detail="Question not found in this session")
    if q.answer is not None and q.answer.verdict is not None:
        raise HTTPException(status_code=409, detail="This question is already answered")

    if int(request.headers.get("content-length") or 0) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Recording is too long")
    wav = await request.body()
    if len(wav) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Recording is too long")
    if not wav:
        raise HTTPException(status_code=400, detail="No audio received")

    t0 = time.perf_counter()
    result = await transcriber.transcribe(wav, dictionary_from(s.submission_text), LANGS[lang])
    took = int((time.perf_counter() - t0) * 1000)

    db.add(
        Transcript(
            question_id=q.id,
            engine=result.engine,
            text=result.text,
            detected_language=result.detected_language,
            audio_ms=result.audio_ms,
        )
    )
    db.commit()
    return TranscribeOut(
        text=result.text,
        engine=result.engine,
        detected_language=result.detected_language,
        audio_ms=result.audio_ms,
        transcribe_ms=took,
    )


@router.post(
    "/{session_id}/answers", response_model=ScoreOut, dependencies=[Depends(answers_limiter)]
)
async def submit_answer(
    session_id: str,
    body: AnswerIn,
    db: Session = Depends(get_db),
    gemini: GeminiService = Depends(get_gemini),
):
    s = _get_session(db, session_id)
    q = next((q for q in s.questions if q.id == body.question_id), None)
    if q is None:
        raise HTTPException(status_code=404, detail="Question not found in this session")

    if q.answer is not None and q.answer.verdict is not None:
        # Already scored: a re-send (e.g. the response was lost) gets the stored result.
        # An answer can't be replaced once scored, so a student can't redo a question.
        a = q.answer
        return ScoreOut(
            verdict=a.verdict,
            evidence_from_answer=a.evidence_answer or "",
            evidence_from_submission=a.evidence_submission or "",
            follow_up_question=a.follow_up or "",
            needs_review=a.needs_review,
        )

    text = body.answer_text.strip()
    # Save first so the answer survives a Gemini failure; a retry updates the same row.
    a = q.answer or Answer(question_id=q.id)
    a.answer_text = text
    a.first_word_ms = body.first_word_ms if text else None
    a.total_ms = body.total_ms
    a.verdict = None
    a.needs_review = False
    # Spoken vs typed is decided here, from transcripts the server made itself; the client
    # cannot claim it.
    spoken = [t for t in q.transcripts if t.text.strip()]
    a.input_source = classify_source(text, [t.text for t in spoken])
    from_voice = a.input_source in ("spoken", "spoken_edited")
    a.transcriber = spoken[-1].engine if from_voice else None
    a.detected_language = (
        next((t.detected_language for t in reversed(spoken) if t.detected_language), None)
        if from_voice
        else None
    )
    s.overall_status = None  # pending until this answer is scored
    db.add(a)
    db.commit()

    result = await gemini.score_answer(s.submission_text, q.text, text)

    a.verdict = result.verdict
    a.evidence_answer = result.evidence_from_answer
    a.evidence_submission = result.evidence_from_submission
    a.follow_up = result.follow_up_question
    a.needs_review = result.needs_review
    db.commit()

    db.refresh(s)
    s.overall_status = overall_status(
        [qq.answer.verdict if qq.answer else None for qq in s.questions]
    )
    db.commit()

    return ScoreOut(
        verdict=result.verdict,
        evidence_from_answer=result.evidence_from_answer,
        evidence_from_submission=result.evidence_from_submission,
        follow_up_question=result.follow_up_question,
        needs_review=result.needs_review,
    )


@router.get("/{session_id}/report", response_model=ReportOut)
def get_report(session_id: str, db: Session = Depends(get_db)):
    s = _get_session(db, session_id)
    answers = []
    for q in s.questions:
        a = q.answer
        answers.append(
            ReportAnswer(
                question=_q_out(q),
                answer_text=a.answer_text if a else None,
                first_word_ms=a.first_word_ms if a else None,
                total_ms=a.total_ms if a else None,
                verdict=a.verdict if a else None,
                evidence_from_answer=a.evidence_answer if a else None,
                evidence_from_submission=a.evidence_submission if a else None,
                follow_up_question=a.follow_up if a else None,
                needs_review=a.needs_review if a else False,
                input_source=a.input_source if a else None,
                transcriber=a.transcriber if a else None,
                detected_language=a.detected_language if a else None,
            )
        )
    return ReportOut(
        session_id=s.id,
        student_name=s.student_name,
        submission_text=s.submission_text,
        created_at=s.created_at,
        overall_status=s.overall_status,
        answers=answers,
    )


@router.get("", response_model=list[SessionSummary])
def list_sessions(db: Session = Depends(get_db)):
    rows = db.scalars(select(DefenseSession).order_by(DefenseSession.created_at.desc())).all()
    return [
        SessionSummary(
            session_id=s.id,
            student_name=s.student_name,
            created_at=s.created_at,
            overall_status=s.overall_status,
        )
        for s in rows
    ]


@router.delete("/{session_id}", status_code=204)
def delete_session(session_id: str, db: Session = Depends(get_db)):
    s = _get_session(db, session_id)
    db.delete(s)
    db.commit()
    return Response(status_code=204)
