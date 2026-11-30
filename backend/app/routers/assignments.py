import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import Teacher, current_teacher
from ..db import get_db
from ..demo_data import add_demo_sessions
from ..models import Assignment, DefenseSession
from ..schemas import (
    AssignmentDetail,
    AssignmentIn,
    AssignmentPublic,
    AssignmentSummary,
    SessionSummary,
)

router = APIRouter(prefix="/assignments", tags=["assignments"])

# No 0/O/1/I so codes are easy to read aloud and type.
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
STATUS_ORDER = {"needs_conversation": 0, "recommend_follow_up": 1, None: 2, "looks_consistent": 3}


def new_code(db: Session) -> str:
    for _ in range(20):
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        if not db.scalar(select(Assignment.id).where(Assignment.code == code)):
            return code
    raise HTTPException(status_code=500, detail="Could not create a share code, please retry")


def session_summary(s: DefenseSession) -> SessionSummary:
    answers = [q.answer for q in s.questions if q.answer and q.answer.answer_text]
    return SessionSummary(
        session_id=s.id,
        student_name=s.student_name,
        created_at=s.created_at,
        overall_status=s.overall_status,
        assignment_title=s.assignment.title if s.assignment else None,
        answered=len(answers),
        spoken_answers=sum(a.input_source in ("spoken", "spoken_edited") for a in answers),
    )


def _summary(a: Assignment) -> dict:
    statuses = [s.overall_status for s in a.sessions]
    return dict(
        id=a.id,
        title=a.title,
        question=a.question or "",
        code=a.code,
        created_at=a.created_at,
        total=len(statuses),
        needs_conversation=statuses.count("needs_conversation"),
        recommend_follow_up=statuses.count("recommend_follow_up"),
        looks_consistent=statuses.count("looks_consistent"),
        in_progress=statuses.count(None),
    )


def owned_assignment(db: Session, assignment_id: str, teacher: Teacher) -> Assignment:
    try:
        uuid.UUID(assignment_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Assignment not found") from None
    a = db.get(Assignment, assignment_id)
    # Someone else's assignment looks exactly like a missing one.
    if a is None or a.teacher_id != teacher.id:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return a


@router.get("/public/{code}", response_model=AssignmentPublic)
def public_assignment(code: str, db: Session = Depends(get_db)):
    a = db.scalar(select(Assignment).where(Assignment.code == code.upper()))
    if a is None:
        raise HTTPException(status_code=404, detail="This assignment link is not valid")
    return AssignmentPublic(title=a.title, question=a.question or "", teacher_name=a.teacher_name)


@router.get("", response_model=list[AssignmentSummary])
def list_assignments(teacher: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(Assignment)
        .where(Assignment.teacher_id == teacher.id)
        .order_by(Assignment.created_at.desc())
    ).all()
    return [AssignmentSummary(**_summary(a)) for a in rows]


@router.post("", response_model=AssignmentSummary, status_code=201)
def create_assignment(
    body: AssignmentIn, teacher: Teacher = Depends(current_teacher), db: Session = Depends(get_db)
):
    a = Assignment(
        teacher_id=teacher.id,
        teacher_name=teacher.name,
        title=body.title,
        question=body.question,
        code=new_code(db),
    )
    db.add(a)
    db.commit()
    return AssignmentSummary(**_summary(a))


@router.post("/demo", response_model=AssignmentSummary, status_code=201)
def load_demo(teacher: Teacher = Depends(current_teacher), db: Session = Depends(get_db)):
    """A sample assignment with two finished defenses, so a new teacher sees a full report."""
    a = Assignment(
        teacher_id=teacher.id,
        teacher_name=teacher.name,
        title="Sample: word frequency program",
        question=(
            "Write a Python program that reads a text file and prints the 5 most common words "
            "with their counts. Ignore punctuation and capital letters."
        ),
        code=new_code(db),
    )
    db.add(a)
    add_demo_sessions(db, a)
    db.commit()
    db.refresh(a)
    return AssignmentSummary(**_summary(a))


@router.get("/{assignment_id}", response_model=AssignmentDetail)
def get_assignment(
    assignment_id: str, teacher: Teacher = Depends(current_teacher), db: Session = Depends(get_db)
):
    a = owned_assignment(db, assignment_id, teacher)
    sessions = sorted(
        a.sessions,
        key=lambda s: (STATUS_ORDER.get(s.overall_status, 2), -s.created_at.timestamp()),
    )
    return AssignmentDetail(**_summary(a), sessions=[session_summary(s) for s in sessions])


@router.delete("/{assignment_id}", status_code=204)
def delete_assignment(
    assignment_id: str, teacher: Teacher = Depends(current_teacher), db: Session = Depends(get_db)
):
    db.delete(owned_assignment(db, assignment_id, teacher))
    db.commit()
    return Response(status_code=204)
