import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


# Native uuid on Postgres (Supabase), CHAR(32) on SQLite (tests); Python always sees str.
UUID = Uuid(as_uuid=False)


class Assignment(Base):
    """Owned by a teacher (a Supabase Auth user). Students defend through its share code."""

    __tablename__ = "assignments"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=_uuid)
    # References auth.users(id) in Postgres (see migrations/003); no FK here so SQLite tests work.
    teacher_id: Mapped[str] = mapped_column(UUID, index=True, nullable=False)
    teacher_name: Mapped[str] = mapped_column(String, nullable=False, default="")
    title: Mapped[str] = mapped_column(String, nullable=False)
    # The task the teacher set (shown to students; context for question generation).
    question: Mapped[str] = mapped_column(Text, nullable=False, default="")
    code: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    sessions: Mapped[list["DefenseSession"]] = relationship(
        back_populates="assignment", cascade="all, delete-orphan", passive_deletes=True
    )


class DefenseSession(Base):
    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=_uuid)
    assignment_id: Mapped[str | None] = mapped_column(
        UUID, ForeignKey("assignments.id", ondelete="CASCADE"), index=True, nullable=True
    )
    student_name: Mapped[str] = mapped_column(String, nullable=False)
    submission_text: Mapped[str] = mapped_column(Text, nullable=False)
    overall_status: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    assignment: Mapped[Assignment | None] = relationship(back_populates="sessions")
    questions: Mapped[list["Question"]] = relationship(
        back_populates="session",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="Question.position",
    )


class Question(Base):
    __tablename__ = "questions"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=_uuid)
    session_id: Mapped[str] = mapped_column(
        UUID, ForeignKey("sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    type: Mapped[str] = mapped_column(String, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)

    session: Mapped[DefenseSession] = relationship(back_populates="questions")
    answer: Mapped["Answer | None"] = relationship(
        back_populates="question",
        cascade="all, delete-orphan",
        passive_deletes=True,
        uselist=False,
    )
    transcripts: Mapped[list["Transcript"]] = relationship(
        cascade="all, delete-orphan", passive_deletes=True, order_by="Transcript.created_at"
    )


class Answer(Base):
    __tablename__ = "answers"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=_uuid)
    question_id: Mapped[str] = mapped_column(
        UUID, ForeignKey("questions.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    answer_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    first_word_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    total_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Null while the answer is saved but not yet scored (e.g. Gemini failed).
    verdict: Mapped[str | None] = mapped_column(String, nullable=True)
    evidence_answer: Mapped[str | None] = mapped_column(Text, nullable=True)
    evidence_submission: Mapped[str | None] = mapped_column(Text, nullable=True)
    follow_up: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Set when Gemini's evidence quote could not be found in the answer (Security tab, layer 4).
    needs_review: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Where the text came from: spoken (recorded in the app and transcribed by the server),
    # spoken_edited (transcript, then noticeably edited), typed (no recording in the app).
    input_source: Mapped[str | None] = mapped_column(String, nullable=True)
    transcriber: Mapped[str | None] = mapped_column(String, nullable=True)  # wispr | gemini
    detected_language: Mapped[str | None] = mapped_column(String, nullable=True)
    # Language the student answered in, and the English translation shown to the teacher.
    answer_language: Mapped[str | None] = mapped_column(String, nullable=True)
    answer_text_en: Mapped[str | None] = mapped_column(Text, nullable=True)
    evidence_answer_en: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    question: Mapped[Question] = relationship(back_populates="answer")


class Transcript(Base):
    """Text of one in-app recording. The audio is never stored."""

    __tablename__ = "transcripts"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=_uuid)
    question_id: Mapped[str] = mapped_column(
        UUID, ForeignKey("questions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    engine: Mapped[str] = mapped_column(String, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    detected_language: Mapped[str | None] = mapped_column(String, nullable=True)
    audio_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
