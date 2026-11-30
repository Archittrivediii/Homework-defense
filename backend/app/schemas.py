from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, Field, field_validator

from .config import MAX_ANSWER, MAX_ASSIGNMENT_QUESTION, MAX_NAME, MAX_SUBMISSION, MAX_TITLE

QuestionType = Literal["why_this_choice", "counterfactual", "modify", "other"]
Verdict = Literal["consistent", "partial", "cant_explain"]
OverallStatus = Literal["needs_conversation", "recommend_follow_up", "looks_consistent"]
InputSource = Literal["spoken", "spoken_edited", "typed"]
Transcriber = Literal["wispr", "gemini"]

# SQLite drops tzinfo; all stored times are UTC, so re-attach it for the API.
UtcDatetime = Annotated[
    datetime, AfterValidator(lambda d: d if d.tzinfo else d.replace(tzinfo=timezone.utc))
]

QUESTION_TYPES: tuple[str, ...] = ("why_this_choice", "counterfactual", "modify", "other")
VERDICTS: tuple[str, ...] = ("consistent", "partial", "cant_explain")


# ---------- Gemini output shapes (plain str so the SDK schema stays simple;
# values are checked again in services/gemini.py) ----------


class GeminiQuestion(BaseModel):
    type: str
    quoted_reference: str = Field(
        description="The exact line, variable name or sentence from the submission this question is about"
    )
    text: str


class GeminiQuestions(BaseModel):
    questions: list[GeminiQuestion]


class GeminiScore(BaseModel):
    verdict: str
    answer_language: str
    answer_in_english: str
    evidence_from_answer: str
    evidence_from_answer_en: str
    evidence_from_submission: str
    follow_up_question: str


# ---------- API ----------


class CreateSessionIn(BaseModel):
    assignment_code: str = Field(pattern=r"^[A-Za-z2-9]{6}$")
    student_name: str = Field(min_length=1, max_length=MAX_NAME)
    submission_text: str = Field(min_length=20, max_length=MAX_SUBMISSION)

    @field_validator("student_name", "submission_text")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("must not be blank")
        return v


class QuestionOut(BaseModel):
    id: str
    position: int
    type: QuestionType
    text: str


class CreateSessionOut(BaseModel):
    session_id: str
    questions: list[QuestionOut]


class AnswerIn(BaseModel):
    question_id: str
    answer_text: str = Field(default="", max_length=MAX_ANSWER)
    first_word_ms: int | None = Field(default=None, ge=0, le=600_000)
    total_ms: int | None = Field(default=None, ge=0, le=600_000)


class ScoreOut(BaseModel):
    verdict: Verdict
    answer_language: str | None = None
    answer_in_english: str | None = None
    evidence_from_answer: str
    evidence_from_answer_en: str | None = None
    evidence_from_submission: str
    follow_up_question: str
    needs_review: bool = False


class TranscribeOut(BaseModel):
    text: str
    engine: Transcriber
    detected_language: str | None
    audio_ms: int
    transcribe_ms: int


class ReportAnswer(BaseModel):
    question: QuestionOut
    answer_text: str | None
    first_word_ms: int | None
    total_ms: int | None
    verdict: Verdict | None
    evidence_from_answer: str | None
    evidence_from_submission: str | None
    follow_up_question: str | None
    needs_review: bool
    input_source: InputSource | None = None
    transcriber: Transcriber | None = None
    detected_language: str | None = None
    # Multilingual: the answer's language and its English translation, for the teacher.
    answer_language: str | None = None
    answer_text_en: str | None = None
    evidence_from_answer_en: str | None = None


class ProgressOut(BaseModel):
    """What a student needs to resume a defense after a reload. No verdicts."""

    session_id: str
    assignment_title: str | None
    questions: list[QuestionOut]
    answered_question_ids: list[str]


class ReportOut(BaseModel):
    session_id: str
    assignment_id: str | None = None
    assignment_title: str | None = None
    assignment_question: str | None = None
    student_name: str
    submission_text: str
    created_at: UtcDatetime
    overall_status: OverallStatus | None
    answers: list[ReportAnswer]


class SessionSummary(BaseModel):
    session_id: str
    student_name: str
    created_at: UtcDatetime
    overall_status: OverallStatus | None
    assignment_title: str | None = None
    spoken_answers: int = 0
    answered: int = 0


class AssignmentIn(BaseModel):
    title: str = Field(min_length=1, max_length=MAX_TITLE)
    question: str = Field(default="", max_length=MAX_ASSIGNMENT_QUESTION)

    @field_validator("title")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("must not be blank")
        return v

    @field_validator("question")
    @classmethod
    def _strip_question(cls, v: str) -> str:
        return v.strip()


class AssignmentPublic(BaseModel):
    """Shown to students on the share link: no ids, no student data."""

    title: str
    question: str = ""
    teacher_name: str


class AssignmentSummary(BaseModel):
    id: str
    title: str
    question: str = ""
    code: str
    created_at: UtcDatetime
    total: int
    needs_conversation: int
    recommend_follow_up: int
    looks_consistent: int
    in_progress: int


class AssignmentDetail(AssignmentSummary):
    sessions: list[SessionSummary]
