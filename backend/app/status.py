"""Overall-status rule (Database tab). Thresholds are a starting guess, to tune on prompt tests."""

from collections.abc import Iterable

from .config import NUM_QUESTIONS

NEEDS_CONVERSATION_MIN_CANT = 2
LOOKS_CONSISTENT_MIN_CONSISTENT = 3


def overall_status(verdicts: Iterable[str | None]) -> str | None:
    """Return None until all questions have a verdict."""
    vs = list(verdicts)
    if len(vs) < NUM_QUESTIONS or any(v is None for v in vs):
        return None
    cant = vs.count("cant_explain")
    consistent = vs.count("consistent")
    if cant >= NEEDS_CONVERSATION_MIN_CANT:
        return "needs_conversation"
    if cant >= 1 or consistent < LOOKS_CONSISTENT_MIN_CONSISTENT:
        return "recommend_follow_up"
    return "looks_consistent"
