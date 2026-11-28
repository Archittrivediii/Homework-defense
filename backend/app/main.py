import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .db import init_db
from .routers import sessions
from .services.gemini import GeminiError

# Logs never include submission or answer text.
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


def create_app() -> FastAPI:
    app = FastAPI(title="Homework Defense API")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_origin],
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["Content-Type"],
    )

    @app.exception_handler(GeminiError)
    async def _gemini_error(_: Request, exc: GeminiError):
        return JSONResponse(status_code=502, content={"detail": str(exc), "retryable": True})

    @app.get("/health")
    def health():
        return {"ok": True}

    app.include_router(sessions.router)
    init_db()
    return app


app = create_app()
