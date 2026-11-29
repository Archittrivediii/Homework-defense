"""Teacher authentication: verify Supabase Auth access tokens (JWTs).

Supabase signs tokens with an asymmetric key (ES256 on this project) and publishes the public
keys at /auth/v1/.well-known/jwks.json, so the backend verifies tokens locally, with no call to
Supabase per request. Keys are cached for an hour and refetched once if a token names an unknown key.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from dataclasses import dataclass

import httpx
import jwt
from fastapi import Header, HTTPException

from .config import settings

log = logging.getLogger("homework_defense.auth")

ALGORITHMS = ["ES256", "RS256"]
_CACHE_S = 3600


@dataclass(frozen=True)
class Teacher:
    id: str
    email: str
    name: str


class _Jwks:
    def __init__(self):
        self._keys: dict[str, object] = {}
        self._fetched = 0.0
        self._lock = threading.Lock()

    def _fetch(self) -> None:
        url = f"{settings.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
        data = httpx.get(url, timeout=5).json()
        keys = {}
        for k in data.get("keys", []):
            try:
                keys[k["kid"]] = jwt.PyJWK.from_json(json.dumps(k)).key
            except (jwt.PyJWKError, KeyError):
                continue
        self._keys, self._fetched = keys, time.time()

    def get(self, kid: str):
        with self._lock:
            stale = time.time() - self._fetched > _CACHE_S
            if stale or kid not in self._keys:
                try:
                    self._fetch()
                except (httpx.HTTPError, ValueError) as e:
                    log.error("could not fetch Supabase signing keys: %s", type(e).__name__)
            return self._keys.get(kid)


jwks = _Jwks()


def _unauthorized(msg: str = "Please sign in as a teacher.") -> HTTPException:
    return HTTPException(status_code=401, detail=msg, headers={"WWW-Authenticate": "Bearer"})


def verify_token(token: str) -> Teacher:
    if not settings.supabase_url:
        raise HTTPException(status_code=503, detail="Sign-in is not configured on the server.")
    try:
        kid = jwt.get_unverified_header(token).get("kid", "")
    except jwt.PyJWTError:
        raise _unauthorized() from None
    key = jwks.get(kid)
    if key is None:
        raise _unauthorized()
    try:
        claims = jwt.decode(
            token,
            key,
            algorithms=ALGORITHMS,
            audience="authenticated",
            issuer=f"{settings.supabase_url.rstrip('/')}/auth/v1",
            options={"require": ["exp", "sub"]},
        )
    except jwt.ExpiredSignatureError:
        raise _unauthorized("Your sign-in has expired. Please sign in again.") from None
    except jwt.PyJWTError:
        raise _unauthorized() from None
    meta = claims.get("user_metadata") or {}
    email = claims.get("email") or ""
    name = meta.get("full_name") or meta.get("name") or email.split("@")[0]
    return Teacher(id=claims["sub"], email=email, name=str(name)[:120])


def current_teacher(authorization: str | None = Header(default=None)) -> Teacher:
    """FastAPI dependency for teacher-only endpoints."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise _unauthorized()
    return verify_token(authorization.split(" ", 1)[1].strip())
