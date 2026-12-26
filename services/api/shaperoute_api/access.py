"""Who may use the API, and how often (TASK-081, ADR-0076).

At home the API answers anyone on the Wi-Fi, as before. Reached from outside
(Tailscale, a Cloudflare Tunnel, a server) it can ask for a key: when
SHAPEROUTE_API_KEY is set, every request but /health (and the pages a browser
opens: back from Strava, and the link of an email) must carry it in the
X-API-Key header, or gets
401 unauthorized. A simple limit in memory keeps
a leaked key, or an app stuck in a loop, from filling the PC: each client
gets at most SHAPEROUTE_RATE_LIMIT POSTs a minute (the requests that make
the API work: routes, outlines, readings, GPX), then 429 too_many_requests.
Polling a route job is a GET and is never limited.
"""

from __future__ import annotations

import hmac
import math
import os
import threading
import time
from collections import deque
from collections.abc import Callable, Mapping
from dataclasses import dataclass

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from shaperoute_api.schemas import ErrorBody, ErrorCode

KEY_VARIABLE = "SHAPEROUTE_API_KEY"
LIMIT_VARIABLE = "SHAPEROUTE_RATE_LIMIT"
KEY_HEADER = "X-API-Key"
# A key typed by hand is easy to guess; DEPLOY.md shows how to make one.
MIN_KEY_LENGTH = 16
# A route takes 5-50 s: 30 a minute is far more than a person asks for.
DEFAULT_POSTS_PER_MINUTE = 30
WINDOW_S = 60.0
# /health stays open: a check that the API is up needs no key. So does the
# page Strava sends the browser back to (strava.py, TASK-187): a browser has
# no key, and the page does nothing without the state the API gave the app.
# So do the pages of the links of an email: «Don't send me these emails»
# (away_email.py, TASK-284; notice_email.py, TASK-262 B; safety_email.py,
# TASK-597, for addresses that may not be MuW's, and its «Accept», part A4),
# a report's
# (report_email.py, TASK-291), and those that confirm an address and choose
# a new password (account_email.py, TASK-300). None does anything without
# the token of its email. So does the page of a live share (live_shares.py,
# TASK-424), which shows nothing without the token of its link, and the page
# of a post opened by its link (post_links.py, TASK-455): only a drawing
# every member sees already, of an owner who leaves the links on. So does
# the page the contacts of a safety check-in open (safety_checkins.py,
# TASK-597): nothing without the token of their warning, and nothing the
# live share's own page does not show. And the review of a drawing for the
# public gallery (gallery_review.py, TASK-596): nothing without the token
# of its email.
OPEN_PATHS = frozenset(
    {
        "/health",
        "/strava/callback",
        "/away-email/stop",
        "/notice-email/stop",
        "/report-link",
        "/email/confirm",
        "/password/reset",
        "/live",
        "/live/checkin",
        "/safety-email/stop",
        "/safety-email/accept",
        "/post",
        "/gallery-review",
    }
)
LIMITED_METHODS = frozenset({"POST"})

# MuW in a browser (TASK-594 part S, web_session.py): a request that came
# with the web key from the web app's own origin was checked there, before
# `CheckAccess`, and carries this mark in its scope. Nothing a client sends
# can put it there. The limit on POSTs applies to it as to any other.
WEB_MARK = "muw.web"

WRONG_KEY = f"Missing or wrong API key: send it in the {KEY_HEADER} header."
TOO_MANY = "Too many requests in a minute: wait a moment and try again."


class AccessConfigError(ValueError):
    """SHAPEROUTE_API_KEY or SHAPEROUTE_RATE_LIMIT cannot be used."""


@dataclass(frozen=True)
class Access:
    """No key: open, as at home. `posts_per_minute` 0: no limit."""

    key: str | None = None
    posts_per_minute: int = DEFAULT_POSTS_PER_MINUTE

    def __post_init__(self) -> None:
        if self.key is not None and len(self.key) < MIN_KEY_LENGTH:
            raise AccessConfigError(
                f"{KEY_VARIABLE} is too short: use at least {MIN_KEY_LENGTH} "
                "characters (docs/DEPLOY.md shows how to make one)."
            )
        if self.posts_per_minute < 0:
            raise AccessConfigError(f"{LIMIT_VARIABLE} cannot be negative.")

    @classmethod
    def from_env(cls, environ: Mapping[str, str] = os.environ) -> Access:
        key = environ.get(KEY_VARIABLE, "").strip() or None
        limit = environ.get(LIMIT_VARIABLE, "").strip()
        if not limit:
            return cls(key=key)
        try:
            posts = int(limit)
        except ValueError:
            raise AccessConfigError(
                f"{LIMIT_VARIABLE} must be a whole number, got {limit!r}."
            ) from None
        return cls(key=key, posts_per_minute=posts)

    def allows(self, sent: str | None) -> bool:
        if self.key is None:
            return True
        # Same time whatever the key sent: nothing to learn from the timing.
        return sent is not None and hmac.compare_digest(
            sent.encode(), self.key.encode()
        )


def from_web(scope: Scope) -> bool:
    """Whether web_session.py let the request in (TASK-594 part S)."""
    return scope.get(WEB_MARK) is True


class RateLimiter:
    """At most `limit` hits for each client in any `window_s` seconds."""

    def __init__(
        self,
        limit: int,
        window_s: float = WINDOW_S,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._limit = limit
        self._window_s = window_s
        self._clock = clock
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def wait_s(self, client: str) -> float:
        """0 and the hit is counted, or the seconds before the next one fits."""
        if self._limit == 0:
            return 0.0
        now = self._clock()
        with self._lock:
            # Forget clients with no recent hits, so the dict does not grow.
            for other in [
                c for c, h in self._hits.items() if h[-1] <= now - self._window_s
            ]:
                del self._hits[other]
            hits = self._hits.setdefault(client, deque())
            while hits and hits[0] <= now - self._window_s:
                hits.popleft()
            if len(hits) >= self._limit:
                return hits[0] + self._window_s - now
            hits.append(now)
            return 0.0

    def give_back(self, client: str) -> None:
        """The last hit of `client` does not count: what it was for did not
        happen."""
        with self._lock:
            hits = self._hits.get(client)
            if hits:
                hits.pop()
            if not hits:
                self._hits.pop(client, None)


def refuse(status: int, code: ErrorCode, message: str, **headers: str) -> JSONResponse:
    body = ErrorBody.model_validate({"error": {"code": code, "message": message}})
    return JSONResponse(status_code=status, content=body.model_dump(), headers=headers)


def protect(
    app: FastAPI,
    access: Access | None = None,
    clock: Callable[[], float] = time.monotonic,
) -> None:
    """Checks key and limit before any route; `access` defaults to the
    environment's."""
    rules = access if access is not None else Access.from_env()
    limiter = RateLimiter(rules.posts_per_minute, clock=clock)
    app.add_middleware(CheckAccess, rules=rules, limiter=limiter)


class CheckAccess:
    """The check of `protect`, as a plain ASGI middleware (TASK-555 part D2):
    the request goes on as it came, the answer comes back as the app sends
    it. As `@app.middleware("http")` it cost about 0.2 ms a request (a task
    group and a stream in memory each), and sent big files in pieces."""

    def __init__(self, app: ASGIApp, rules: Access, limiter: RateLimiter) -> None:
        self.app = app
        self.rules = rules
        self.limiter = limiter

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        request = Request(scope)
        refused = self.refused(request)
        if refused is not None:
            await refused(scope, receive, send)
            return
        await self.app(scope, receive, send)

    def refused(self, request: Request) -> JSONResponse | None:
        """The answer that stops `request`; None when it goes on."""
        if request.url.path in OPEN_PATHS:
            return None
        if not from_web(request.scope) and not self.rules.allows(
            request.headers.get(KEY_HEADER)
        ):
            return refuse(401, "unauthorized", WRONG_KEY)
        if request.method in LIMITED_METHODS:
            client = request.client.host if request.client else "unknown"
            wait = self.limiter.wait_s(client)
            if wait > 0:
                return refuse(
                    429,
                    "too_many_requests",
                    TOO_MANY,
                    **{"Retry-After": str(math.ceil(wait))},
                )
        return None
