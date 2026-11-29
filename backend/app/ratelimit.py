"""Tiny in-memory per-IP sliding-window limiter. Good enough for a single-process demo."""

import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request


class RateLimiter:
    def __init__(self, per_minute: int, window_s: float = 60.0):
        self.per_minute = per_minute
        self.window_s = window_s
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        q = self._hits[key]
        while q and now - q[0] > self.window_s:
            q.popleft()
        if len(q) >= self.per_minute:
            raise HTTPException(status_code=429, detail="Too many requests. Please wait a minute.")
        q.append(now)

    def reset(self) -> None:
        self._hits.clear()

    def __call__(self, request: Request) -> None:
        self.check(request.client.host if request.client else "unknown")
