import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .db import init_db
from .routers import assignments, sessions
from .services.gemini import GeminiError
from .services.transcribe import TranscribeError

# Logs never include submission or answer text.
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


def create_app() -> FastAPI:
    app = FastAPI(title="Homework Defense API")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_origin],
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["Content-Type", "Authorization"],
    )

    @app.exception_handler(GeminiError)
    async def _gemini_error(_: Request, exc: GeminiError):
        return JSONResponse(status_code=502, content={"detail": str(exc), "retryable": True})

    @app.exception_handler(TranscribeError)
    async def _transcribe_error(_: Request, exc: TranscribeError):
        return JSONResponse(
            status_code=exc.status, content={"detail": str(exc), "retryable": exc.retryable}
        )

    @app.get("/health")
    def health():
        return {"ok": True}

    @app.get("/config")
    def public_config():
        """Lets the UI say which engine transcribes voice (no secrets)."""
        from .services.transcribe import get_transcriber

        return {"transcriber": get_transcriber().name}

    app.include_router(sessions.router)
    app.include_router(assignments.router)
    init_db()
    return app


app = create_app()
