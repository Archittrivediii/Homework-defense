"""Speech to text for spoken answers.

Primary engine: the Wispr Flow API (https://api-docs.wisprflow.ai). The browser records 16 kHz
mono WAV, the backend sends it to Wispr with the Wispr key kept server-side, and the submission's
identifiers go in as Wispr's dictionary_context so code terms come out right.

Without WISPR_API_KEY, Gemini transcribes as a stand-in so the flow can be tested; every
transcript records which engine produced it, and the report shows that honestly.
"""

from __future__ import annotations

import asyncio
import base64
import difflib
import io
import logging
import re
import wave
from dataclasses import dataclass

import httpx

from ..config import MAX_AUDIO_MS, settings

log = logging.getLogger("homework_defense.transcribe")

APP_CONTEXT = {"name": "Homework Defense", "type": "other"}


class TranscribeError(Exception):
    def __init__(self, message: str, status: int = 502, retryable: bool = True):
        super().__init__(message)
        self.status = status
        self.retryable = retryable


@dataclass
class TranscriptResult:
    text: str
    engine: str  # "wispr" | "gemini"
    detected_language: str | None
    audio_ms: int


# ------------------------------------------------------------------ audio


def check_wav(data: bytes) -> int:
    """Validate the 16 kHz mono 16-bit WAV that Wispr requires. Returns duration in ms."""
    try:
        with wave.open(io.BytesIO(data)) as w:
            rate, channels, width, frames = (
                w.getframerate(),
                w.getnchannels(),
                w.getsampwidth(),
                w.getnframes(),
            )
    except (wave.Error, EOFError) as e:
        raise TranscribeError("Audio must be a WAV file.", 400, False) from e
    if (rate, channels, width) != (16000, 1, 2):
        raise TranscribeError("Audio must be 16 kHz mono 16-bit WAV.", 400, False)
    ms = int(frames * 1000 / rate)
    if ms > MAX_AUDIO_MS:
        raise TranscribeError("Recording is too long.", 413, False)
    return ms


# --------------------------------------------------- vocabulary from the work

_TOKEN = re.compile(r"[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*")
_COMMON = set(
    """The This That These Those There Then When What Why How Which While With For From Into
    And But Not Also Step Answer Question Solution Problem Conclusion Therefore Since First Second
    Last Another Some Many Most Every Each Our Your Their His Her Its""".split()
)


def dictionary_from(submission: str, limit: int = 60) -> list[str]:
    """Names a student will say out loud that a generic transcriber would misspell:
    identifiers (top_words, counts.get, camelCase) and proper nouns (Kabir)."""
    seen: dict[str, None] = {}
    for tok in _TOKEN.findall(submission):
        if len(tok) < 3 or len(tok) > 40 or tok in _COMMON:
            continue
        is_code = "_" in tok or "." in tok or bool(re.search(r"[a-z][A-Z]", tok))
        is_name = tok[0].isupper() and tok[1:].islower()
        if is_code or is_name:
            seen.setdefault(tok, None)
        if len(seen) >= limit:
            break
    return list(seen)


# ---------------------------------------------------------------- engines


class WisprTranscriber:
    name = "wispr"

    def __init__(self, api_key: str, base_url: str, client: httpx.AsyncClient | None = None):
        self._key = api_key
        self._base = base_url.rstrip("/")
        self._client = client or httpx.AsyncClient(timeout=settings.wispr_timeout_s)

    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self._key}"}

    async def warm_up(self) -> None:
        """Wispr's warm-up endpoint cuts latency for the first real call. Best effort."""
        try:
            await self._client.get(f"{self._base}/warmup_dash", headers=self._headers())
        except httpx.HTTPError as e:
            log.info("wispr warm-up failed: %s", type(e).__name__)

    async def transcribe(
        self, wav: bytes, dictionary: list[str], language: list[str] | None
    ) -> TranscriptResult:
        audio_ms = check_wav(wav)
        body: dict = {
            "audio": base64.b64encode(wav).decode("ascii"),
            "context": {"app": APP_CONTEXT, "dictionary_context": dictionary},
        }
        if language:
            body["language"] = language
        try:
            r = await self._client.post(f"{self._base}/api", json=body, headers=self._headers())
        except httpx.TimeoutException as e:
            raise TranscribeError("Wispr Flow took too long. Please try again.") from e
        except httpx.HTTPError as e:
            raise TranscribeError("Could not reach Wispr Flow. Please try again.") from e

        if r.status_code == 401:
            log.error("wispr rejected the API key (401)")
            raise TranscribeError("Voice transcription is not set up correctly on the server.", 502, False)
        if r.status_code == 413:
            raise TranscribeError("Recording is too long.", 413, False)
        if r.status_code >= 400:
            log.warning("wispr error %s", r.status_code)
            raise TranscribeError("Wispr Flow could not transcribe that. Please try again.")
        try:
            data = r.json()
            text = str(data.get("text") or "").strip()
        except ValueError as e:
            raise TranscribeError("Wispr Flow returned an unexpected response.") from e
        return TranscriptResult(text, self.name, data.get("detected_language"), audio_ms)


GEMINI_TRANSCRIBE_PROMPT = """Transcribe this student's spoken answer exactly as spoken.
They may speak any language (English, Hindi, Tamil, Bengali, Telugu, Marathi, ...) or mix languages.
Write each language in its usual script; write mixed Hindi-English (Hinglish) in Latin script as
spoken. Do not translate, correct grammar, summarize or add anything. Output only the transcript.
If there is no speech, output nothing.{lang_hint}
Words that may appear (spell them like this): {vocab}"""


class GeminiTranscriber:
    """Stand-in until a Wispr Flow key is configured."""

    name = "gemini"

    async def warm_up(self) -> None:
        return None

    async def transcribe(
        self, wav: bytes, dictionary: list[str], language: list[str] | None
    ) -> TranscriptResult:
        from google import genai
        from google.genai import errors, types

        audio_ms = check_wav(wav)
        client = genai.Client(api_key=settings.gemini_api_key)
        contents = [
            types.Part.from_bytes(data=wav, mime_type="audio/wav"),
            GEMINI_TRANSCRIBE_PROMPT.format(
                vocab=", ".join(dictionary) or "(none)",
                lang_hint=f"\nThe student chose this language: {language[0]}." if language else "",
            ),
        ]
        cfg = types.GenerateContentConfig(temperature=0)
        models = [m for m in (settings.gemini_model, settings.gemini_fallback_model) if m]
        for i, model in enumerate(models):
            try:
                r = await asyncio.wait_for(
                    client.aio.models.generate_content(model=model, contents=contents, config=cfg),
                    timeout=settings.gemini_timeout_s,
                )
                return TranscriptResult((r.text or "").strip(), self.name, None, audio_ms)
            except errors.APIError as e:
                if e.code in (429, 503) and i + 1 < len(models):
                    continue
                log.warning("gemini transcription failed: %s", e.code)
                break
            except asyncio.TimeoutError:
                log.warning("gemini transcription timed out")
                break
        raise TranscribeError("Could not transcribe that. Please try again or type your answer.")


class UnconfiguredTranscriber:
    name = "none"

    async def warm_up(self) -> None:
        return None

    async def transcribe(self, *_a) -> TranscriptResult:
        raise TranscribeError("Voice key not set: transcription is not configured on the server (GEMINI_API_KEY). You can type the answer instead.", 503, True)


_transcriber = None


def get_transcriber():
    """FastAPI dependency: Wispr Flow when WISPR_API_KEY is set, else the Gemini stand-in."""
    global _transcriber
    if _transcriber is None:
        if settings.wispr_api_key:
            _transcriber = WisprTranscriber(settings.wispr_api_key, settings.wispr_base_url)
        elif settings.gemini_api_key and settings.gemini_model:
            log.warning("WISPR_API_KEY not set: using Gemini as a stand-in transcriber")
            _transcriber = GeminiTranscriber()
        else:
            _transcriber = UnconfiguredTranscriber()
    return _transcriber


# ---------------------------------------------------- spoken vs typed label


def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", s.lower())).strip()


def classify_source(answer_text: str, transcripts: list[str]) -> str | None:
    """Compare the submitted answer with what the server itself transcribed for this question.

    spoken: the answer is essentially the transcript (small fixes allowed).
    spoken_edited: built on the transcript but noticeably changed.
    typed: no in-app recording, or the text does not come from it (e.g. pasted, or dictated
    by the Wispr desktop app into the box).
    """
    answer = _norm(answer_text)
    if not answer:
        return None
    spoken = _norm(" ".join(t for t in transcripts if t.strip()))
    if not spoken:
        return "typed"
    ratio = difflib.SequenceMatcher(None, answer, spoken, autojunk=False).ratio()
    if ratio >= 0.85:
        return "spoken"
    if ratio >= 0.5:
        return "spoken_edited"
    return "typed"
