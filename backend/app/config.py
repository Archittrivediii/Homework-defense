"""Settings read from environment variables (and backend/.env if present)."""

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")


@dataclass(frozen=True)
class Settings:
    # repr=False: secrets must never show up in tracebacks or logs.
    gemini_api_key: str = field(default=os.getenv("GEMINI_API_KEY", ""), repr=False)
    gemini_model: str = os.getenv("GEMINI_MODEL", "")
    # Used once when the main model is overloaded (503) or out of quota (429). Optional.
    gemini_fallback_model: str = os.getenv("GEMINI_FALLBACK_MODEL", "")
    gemini_timeout_s: float = float(os.getenv("GEMINI_TIMEOUT_S", "20"))
    question_temperature: float = 0.7
    scoring_temperature: float = 0.1
    # Wispr Flow API (https://api-docs.wisprflow.ai). Without a key, Gemini transcribes as a
    # stand-in and the report says so.
    wispr_api_key: str = field(default=os.getenv("WISPR_API_KEY", ""), repr=False)
    wispr_base_url: str = os.getenv(
        "WISPR_BASE_URL", "https://platform-api.wisprflow.ai/api/v1/dash"
    )
    wispr_timeout_s: float = float(os.getenv("WISPR_TIMEOUT_S", "15"))
    frontend_origin: str = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
    # Supabase Postgres connection string in production; SQLite file as a local fallback.
    database_url: str = field(
        default=os.getenv("DATABASE_URL", "sqlite:///./homework_defense.db"), repr=False
    )
    rate_limit_sessions_per_min: int = int(os.getenv("RATE_LIMIT_SESSIONS_PER_MIN", "10"))
    rate_limit_answers_per_min: int = int(os.getenv("RATE_LIMIT_ANSWERS_PER_MIN", "40"))
    rate_limit_transcribe_per_min: int = int(os.getenv("RATE_LIMIT_TRANSCRIBE_PER_MIN", "60"))


settings = Settings()

# Input limits (Security tab)
MAX_NAME = 80
MAX_SUBMISSION = 8000
MAX_ANSWER = 1500
NUM_QUESTIONS = 4
MAX_AUDIO_BYTES = 2_000_000  # ~60 s of 16 kHz mono 16-bit WAV
MAX_AUDIO_MS = 45_000  # 30 s answer + grace, with headroom
