"""Gemini calls plus the output checks from the Architecture and Security tabs.

`GeminiService` takes a low-level `llm` coroutine (system, prompt, schema, temperature) -> raw
JSON text. Production uses `google_genai_llm`; tests pass a fake, so all validation and retry
logic below is exercised without network calls.
"""

from __future__ import annotations

import asyncio
import logging
import re
from dataclasses import dataclass
from typing import Awaitable, Callable

from pydantic import BaseModel, ValidationError

from .. import prompts
from ..config import NUM_QUESTIONS, settings
from ..schemas import QUESTION_TYPES, VERDICTS, GeminiQuestions, GeminiScore

log = logging.getLogger("homework_defense.gemini")

LLM = Callable[[str, str, type[BaseModel], float], Awaitable[str]]

REQUIRED_TYPES = ("why_this_choice", "counterfactual", "modify")

_STOPWORDS = set(
    """the a an and or but if then else for while with without from into onto this that these those
    what why how when where which who whom your you they them their there here have has had does did
    done doing would could should will shall can may might must about above below over under than
    each every some any more most less such only also just very same other another being been were
    was are is it its of to in on at by as be not no yes so do say said part line code use used
    using write wrote explain change changed happen happens instead one two three four""".split()
)


class GeminiError(Exception):
    """Gemini failed after the allowed retry. Message is safe to show to users."""


@dataclass
class ScoreResult:
    verdict: str
    evidence_from_answer: str
    evidence_from_submission: str
    follow_up_question: str
    needs_review: bool = False
    answer_language: str | None = None
    answer_in_english: str | None = None
    evidence_from_answer_en: str | None = None


def clean_language(code: str) -> str | None:
    code = code.strip().lower().replace("_", "-").split("-")[0]
    return code if re.fullmatch(r"[a-z]{2,3}", code) else None


# ------------------------------------------------------------------ helpers


def normalize(s: str) -> str:
    s = s.lower().replace("’", "'").replace("“", '"').replace("”", '"')
    s = re.sub(r"\s+", " ", s)
    return s.strip().strip(" .,;:!?\"'`")


def content_words(s: str) -> set[str]:
    words = re.findall(r"[a-zA-Z_][a-zA-Z0-9_]{2,}", s.lower())
    return {w for w in words if w not in _STOPWORDS}


def question_is_specific(q_text: str, quoted: str, submission: str) -> bool:
    """Cheap specificity check: the quote is really in the submission, or the question
    shares at least one content word with it."""
    sub_norm = normalize(submission)
    if quoted and normalize(quoted) and normalize(quoted) in sub_norm:
        return True
    return bool(content_words(q_text) & content_words(submission))


def evidence_in_answer(evidence: str, answer: str) -> bool:
    ev = normalize(evidence)
    if not ev:
        return True
    return ev in normalize(answer)


def contains_forbidden(*texts: str) -> bool:
    joined = " ".join(texts).lower()
    return any(re.search(rf"\b{w}\b", joined) for w in prompts.FORBIDDEN_WORDS)


# ------------------------------------------------------------------ service


class GeminiService:
    def __init__(self, llm: LLM):
        self._llm = llm

    async def _call(self, system: str, prompt: str, schema: type[BaseModel], temperature: float):
        """One attempt. Returns a parsed model, or raises _AttemptFailed with feedback."""
        try:
            raw = await self._llm(system, prompt, schema, temperature)
        except GeminiError:
            raise  # not configured: retrying cannot help
        except asyncio.TimeoutError as e:
            raise _AttemptFailed("timeout", None) from e
        except Exception as e:  # network / API errors; log the status only, never student text
            log.warning("gemini call failed: %s %s", type(e).__name__, getattr(e, "code", ""))
            raise _AttemptFailed("api_error", None) from e
        try:
            return schema.model_validate_json(raw)
        except ValidationError as e:
            raise _AttemptFailed(
                "malformed",
                "The output was not valid JSON matching the schema. Return only the JSON object.",
            ) from e

    # -------------------------------------------------------------- questions

    async def generate_questions(self, submission: str, task: str | None = None) -> list[dict]:
        feedback: str | None = None
        best: list[dict] | None = None
        for attempt in range(2):
            try:
                out: GeminiQuestions = await self._call(
                    prompts.QUESTION_SYSTEM,
                    prompts.question_prompt(submission, feedback, task),
                    GeminiQuestions,
                    settings.question_temperature,
                )
            except _AttemptFailed as f:
                feedback = f.feedback
                continue

            questions, problems = self._check_questions(out, submission)
            if len(questions) == NUM_QUESTIONS:
                best = questions
            if not problems and best:
                return best
            feedback = " ".join(problems)
            log.info("question check failed on attempt %d: %s", attempt + 1, feedback)

        if best:  # four usable questions, just not perfect: better than failing the student
            return best
        raise GeminiError("Could not generate questions. Please try again.")

    @staticmethod
    def _check_questions(out: GeminiQuestions, submission: str) -> tuple[list[dict], list[str]]:
        problems: list[str] = []
        items = [q for q in out.questions if q.text.strip()][:NUM_QUESTIONS]
        if len(items) < NUM_QUESTIONS:
            problems.append(f"Exactly {NUM_QUESTIONS} questions are required.")

        questions = []
        for i, q in enumerate(items, start=1):
            qtype = q.type.strip().lower()
            if qtype not in QUESTION_TYPES:
                qtype = "other"
            if not question_is_specific(q.text, q.quoted_reference, submission):
                problems.append(
                    f"Question {i} is not about a specific part of the submission"
                    " (its quoted_reference was not found in the submission)."
                )
            questions.append(
                {
                    "position": i,
                    "type": qtype,
                    "text": q.text.strip(),
                    "quoted_reference": q.quoted_reference.strip(),
                }
            )

        types = {q["type"] for q in questions}
        missing = [t for t in REQUIRED_TYPES if t not in types]
        if missing:
            problems.append("Missing question types: " + ", ".join(missing) + ".")
        return questions, problems

    # ---------------------------------------------------------------- scoring

    async def score_answer(self, submission: str, question: str, answer: str) -> ScoreResult:
        if not answer.strip():
            return empty_answer_score()

        feedback: str | None = None
        fallback: ScoreResult | None = None
        for _ in range(2):
            try:
                out: GeminiScore = await self._call(
                    prompts.SCORING_SYSTEM,
                    prompts.scoring_prompt(submission, question, answer, feedback),
                    GeminiScore,
                    settings.scoring_temperature,
                )
            except _AttemptFailed as f:
                feedback = f.feedback
                continue

            verdict = out.verdict.strip().lower()
            if verdict not in VERDICTS:
                feedback = 'verdict must be exactly "consistent", "partial" or "cant_explain".'
                continue

            lang = clean_language(out.answer_language)
            english = out.answer_in_english.strip()[:4000]
            if lang == "en" or not english:
                english = answer  # already English (or no translation): show the real words
            result = ScoreResult(
                verdict=verdict,
                evidence_from_answer=out.evidence_from_answer.strip(),
                evidence_from_submission=out.evidence_from_submission.strip(),
                follow_up_question=out.follow_up_question.strip(),
                answer_language=lang,
                answer_in_english=english,
                evidence_from_answer_en=(
                    out.evidence_from_answer.strip() if lang == "en" else out.evidence_from_answer_en.strip()
                ),
            )
            problems = []
            if not evidence_in_answer(result.evidence_from_answer, answer):
                problems.append(
                    "evidence_from_answer must be copied exactly from the student's answer."
                )
            if contains_forbidden(
                result.follow_up_question, result.evidence_from_submission, result.answer_in_english or ""
            ) and not contains_forbidden(answer):
                problems.append("Do not use accusatory words such as 'cheated' or 'plagiarized'.")
            if not problems:
                return result
            fallback = result
            feedback = " ".join(problems)

        if fallback:
            # Valid verdict but evidence could not be verified: keep it, flag for the teacher.
            fallback.needs_review = True
            if contains_forbidden(fallback.follow_up_question):
                fallback.follow_up_question = "Ask the student to walk you through this part."
            return fallback
        raise GeminiError("Could not score this answer. Your answer is saved; please retry.")


class _AttemptFailed(Exception):
    def __init__(self, kind: str, feedback: str | None):
        super().__init__(kind)
        self.feedback = feedback


def empty_answer_score() -> ScoreResult:
    return ScoreResult(
        verdict="cant_explain",
        evidence_from_answer="",
        evidence_from_submission="",
        follow_up_question="The student gave no answer. Ask this question again in person.",
    )


# ------------------------------------------------------- real google-genai


def google_genai_llm() -> LLM:
    from google import genai
    from google.genai import errors, types

    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is not set (see backend/.env.example)")
    if not settings.gemini_model:
        raise RuntimeError("GEMINI_MODEL is not set (see backend/.env.example)")

    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=int(settings.gemini_timeout_s * 1000)),
    )

    async def one(model: str, system: str, prompt: str, schema: type[BaseModel], temperature: float):
        resp = await asyncio.wait_for(
            client.aio.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system,
                    temperature=temperature,
                    response_mime_type="application/json",
                    response_schema=schema,
                ),
            ),
            timeout=settings.gemini_timeout_s,
        )
        return resp.text or ""

    async def call(system: str, prompt: str, schema: type[BaseModel], temperature: float) -> str:
        try:
            return await one(settings.gemini_model, system, prompt, schema, temperature)
        except errors.APIError as e:
            # 429/503 come back fast and are about this model's capacity or quota, so a
            # different model usually works straight away. Other errors go to the normal retry.
            if e.code not in (429, 503) or not settings.gemini_fallback_model:
                raise
            log.warning("gemini %s on %s, using fallback model", e.code, settings.gemini_model)
            return await one(settings.gemini_fallback_model, system, prompt, schema, temperature)

    return call


_service: GeminiService | None = None


def _unconfigured_llm(reason: str) -> LLM:
    async def call(*_args) -> str:
        raise GeminiError(
            "AI key not set: GEMINI_API_KEY is not configured on the server, so new "
            "defenses can't start. The sample class on the teacher dashboard works without it."
        )

    log.error("%s", reason)
    return call


def get_gemini() -> GeminiService:
    """FastAPI dependency. Created lazily so the app starts without a key: seeded reports and
    empty answers still work, and AI calls fail with a clear, retryable 502."""
    global _service
    if _service is None:
        try:
            _service = GeminiService(google_genai_llm())
        except RuntimeError as e:
            _service = GeminiService(_unconfigured_llm(str(e)))
    return _service
