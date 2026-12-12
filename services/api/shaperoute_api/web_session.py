"""MuW in a browser: who a page is, without a token a script can read
(TASK-594 part S, ADR-0460).

A phone keeps its token in the keychain and sends it as "Authorization:
Bearer" (accounts.py). A page has no keychain: what its scripts can read,
any script that gets into the page can read too. So for the web app, and
for it alone, the same token travels in a cookie the browser keeps and no
script sees:

    __Host-muw-session=<token>; Max-Age=…; Path=/; Secure; HttpOnly;
    SameSite=Strict

It is the session of accounts.py, kept elsewhere: the same row, the same 90
days from its last use, ended by the same DELETE /session.

A request is the web app's when it carries the web key
(SHAPEROUTE_WEB_API_KEY) in X-API-Key **and** `Origin` is exactly the web
app's. The web key is in the page's JavaScript, so it is no secret: alone,
without that origin, it opens nothing. Only such a request has its cookie
read, and whatever Authorization header it carried is dropped: in a
browser the cookie is the only way in. Everyone else (the phones, with
their key) goes on exactly as before, and a cookie they send is not read.

What stops a request another site makes a browser send (CSRF): the cookie
is SameSite=Strict; the cookie is read only with the exact origin, which a
page cannot forge; X-API-Key is not a header a form can send, so the
browser asks first (the preflight) and only the web app's origin gets a
yes. A sibling site (getmuw.app) is "same site" for the browser, so
SameSite alone would let it through: the exact origin does not. `__Host-`
keeps a sibling from writing the cookie.

Without SHAPEROUTE_WEB_API_KEY none of this exists: `install_web_session`
adds nothing, no preflight is answered, no cookie is read or written.
"""

from __future__ import annotations

import asyncio
import hmac
import os
import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Any

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import Response
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from shaperoute_api.access import (
    KEY_HEADER,
    KEY_VARIABLE,
    MIN_KEY_LENGTH,
    WEB_MARK,
    WRONG_KEY,
    AccessConfigError,
    from_web,
    refuse,
)
from shaperoute_api.web_limits import (
    BODY_TOO_LARGE,
    BODY_TOO_LATE,
    BODY_WAIT_MOST_S,
    BODY_WAIT_S,
    WebLimits,
    body_wait_s,
    is_large,
    most_bytes,
    path_bytes,
)

WEB_KEY_VARIABLE = "SHAPEROUTE_WEB_API_KEY"
# The one origin of the web app (ADR-0460): a constant, so that no setting
# can widen it. Compared as written: a browser sends it in lower case,
# without a path or a final slash.
WEB_ORIGIN = "https://app.getmuw.app"
# `__Host-`: the browser takes it only with Secure, Path=/ and no Domain,
# so only this host can write it and only this host gets it back.
COOKIE = "__Host-muw-session"
# As SESSION_DAYS of accounts.py (the user's choice, 2026-12-09: «90 come
# il telefono»); test_web_session.py keeps the two equal.
COOKIE_DAYS = 90
# secrets.token_urlsafe(32) is 43 of these characters. Anything else in
# the cookie is not a token of ours and never becomes a header.
TOKEN = re.compile(r"[A-Za-z0-9_-]{32,128}")
BLANKS = " \t"
# Where `WebSession` leaves the token of the cookie a web request came
# with, beside the mark: None without one.
WEB_TOKEN = "muw.web.token"
# What the preflight says yes to. No Authorization: a page never sends a
# Bearer token. The headers are those the app sends (apps/mobile/src/api).
ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE"
ALLOWED_HEADERS = "X-API-Key, Content-Type, If-None-Match, X-MuW-Reads, X-Phone-Id"
EXPOSED_HEADERS = "Retry-After, Content-Disposition, ETag"
PREFLIGHT_MAX_AGE_S = 600
# The only way in from a browser is email and password (hiddenOnWeb.ts):
# the other ways answer with a token in the body, which a page must never
# hold. Until they have a cookie answer of their own, the web gets none.
PROVIDER_SIGN_IN = re.compile(r"/session/[^/]+/?")
NO_PROVIDERS = "In the browser, sign in with email and password."
SIGN_OUT_FAILED = (
    "The session could not be ended on the server: this browser has forgotten it."
)


class WebSessionConfigError(AccessConfigError):
    """SHAPEROUTE_WEB_API_KEY cannot be used."""


@dataclass(frozen=True)
class WebAccess:
    """No key: off, and the API has no web app."""

    key: str | None = None
    origin: str = WEB_ORIGIN

    def __post_init__(self) -> None:
        if self.key is not None and len(self.key) < MIN_KEY_LENGTH:
            raise WebSessionConfigError(
                f"{WEB_KEY_VARIABLE} is too short: use at least "
                f"{MIN_KEY_LENGTH} characters (docs/DEPLOY.md shows how to "
                "make one)."
            )

    @classmethod
    def from_env(cls, environ: Mapping[str, str] = os.environ) -> WebAccess:
        key = environ.get(WEB_KEY_VARIABLE, "").strip() or None
        # The phones' key opens the API from anywhere: the same value here
        # would make it public, in the page's JavaScript.
        if key is not None and key == environ.get(KEY_VARIABLE, "").strip():
            raise WebSessionConfigError(
                f"{WEB_KEY_VARIABLE} must not be the value of {KEY_VARIABLE}: "
                "the web key is public, make a new one."
            )
        return cls(key=key)

    @property
    def on(self) -> bool:
        return self.key is not None

    def ours(self, origin: str | None) -> bool:
        """Whether `origin` is the web app's, to the letter."""
        return self.on and origin == self.origin

    def allows(self, sent: str | None) -> bool:
        if self.key is None or sent is None:
            return False
        return hmac.compare_digest(sent.encode(), self.key.encode())


def is_web(scope: Scope) -> bool:
    """Whether the request is the web app's: only `WebSession` says so."""
    return from_web(scope)


def cookie_of(scope: Scope) -> str | None:
    """The token of the cookie a web request came with, if it had one."""
    token = scope.get(WEB_TOKEN) if from_web(scope) else None
    return token if isinstance(token, str) else None


def session_cookie(token: str, days: int = COOKIE_DAYS) -> str:
    return (
        f"{COOKIE}={token}; Max-Age={days * 24 * 60 * 60}; Path=/; Secure; "
        "HttpOnly; SameSite=Strict"
    )


def no_cookie() -> str:
    """What makes the browser forget the cookie."""
    return f"{COOKIE}=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict"


def cookie_token(cookies: list[str]) -> str | None:
    """The token of the `Cookie` headers of a request, or None: no cookie
    of ours, more than one, or one that is not the shape of a token."""
    # Only the space and the tab a browser puts between cookies are taken
    # off. A plain `strip()` takes off 0xA0, 0x85, 0x1F too: a cookie named
    # with one of them before `__Host-` is not ours, and a sibling host can
    # write it for the whole domain.
    found = [
        value.strip(BLANKS)
        for header in cookies
        for name, _, value in (pair.partition("=") for pair in header.split(";"))
        if name.strip(BLANKS) == COOKIE
    ]
    if len(found) != 1 or TOKEN.fullmatch(found[0]) is None:
        return None
    return found[0]


def signed_in(
    token: str, user: dict[str, Any], status: int, days: int = COOKIE_DAYS
) -> JSONResponse:
    """The answer of a sign in to the web app: the account in the body, the
    token in the cookie alone."""
    return JSONResponse(
        status_code=status,
        content={"user": user},
        headers={
            "Set-Cookie": session_cookie(token, days),
            "Cache-Control": "no-store",
        },
    )


def no_cookies(_: int) -> list[str]:
    return []


def client_of(scope: Scope) -> str:
    """Who a limit counts: the address uvicorn gives (web_limits.py says
    why it is the person's own behind Caddy)."""
    client = scope.get("client")
    return str(client[0]) if client else "unknown"


def declared_length(headers: Headers) -> int | None:
    """The Content-Length a request declares; None without one that reads
    (a body sent in chunks has none)."""
    written = headers.get("content-length", "").strip()
    return int(written) if written.isascii() and written.isdigit() else None


async def read_body(
    receive: Receive, most: int, least_s: float, most_s: float
) -> bytes | JSONResponse | None:
    """The whole body of a request, at most `most` bytes: the bytes, the
    answer to a body that is larger, or None when who sent it went away.
    Raises TimeoutError when it comes too slowly: from its start it has
    `least_s` seconds and the time its bytes so far needed at the least
    speed (`body_wait_s`), `most_s` at the most. Silence earns nothing."""
    began = asyncio.get_running_loop().time()
    parts: list[bytes] = []
    size = 0
    while True:
        passed = asyncio.get_running_loop().time() - began
        left = body_wait_s(size, least_s, most_s) - passed
        if left <= 0:
            raise TimeoutError
        message = await asyncio.wait_for(receive(), left)
        if message["type"] != "http.request":
            # http.disconnect: nobody is there to answer.
            return None
        part = message.get("body", b"")
        size += len(part)
        if size > most:
            return too_large(most)
        parts.append(part)
        if not message.get("more_body", False):
            return b"".join(parts)


def too_large(most: int) -> JSONResponse:
    return refuse(413, "http_error", BODY_TOO_LARGE.format(most=most))


def given_once(body: bytes, receive: Receive) -> Receive:
    """A `receive` that hands the API the body already read, once and
    whole, and then is the server's own again (for a client that goes
    away). The body is not kept here after it was handed over."""
    waiting = [body]

    async def replayed() -> Message:
        if waiting:
            return {"type": "http.request", "body": waiting.pop(), "more_body": False}
        return await receive()

    return replayed


def install_web_session(
    app: FastAPI,
    rules: WebAccess | None = None,
    limits: WebLimits | None = None,
    body_wait_s: float = BODY_WAIT_S,
) -> None:
    """The web app's way in, around everything added before it (so call it
    after `protect`); `rules` defaults to the environment's. Without the
    web key nothing is added. `limits`: those of web_limits.py, new ones
    without. `body_wait_s`: how long the body of a request of work may
    take to arrive."""
    web = rules if rules is not None else WebAccess.from_env()
    if web.on:
        app.add_middleware(
            WebSession, rules=web, limits=limits, body_wait_s=body_wait_s
        )


class WebSession:
    """A plain ASGI middleware, as `CheckAccess` (TASK-555 part D2). It
    touches only the requests whose Origin is the web app's."""

    def __init__(
        self,
        app: ASGIApp,
        rules: WebAccess,
        limits: WebLimits | None = None,
        body_wait_s: float = BODY_WAIT_S,
        body_wait_most_s: float = BODY_WAIT_MOST_S,
    ) -> None:
        self.app = app
        self.rules = rules
        self.limits = limits if limits is not None else WebLimits()
        self.body_wait_s = body_wait_s
        self.body_wait_most_s = body_wait_most_s

    async def body_of(
        self, headers: Headers, receive: Receive, method: str, path: str, client: str
    ) -> bytes | JSONResponse | None:
        """The body of a request of work, read here before the request is
        counted against all the web's (review R1): a body that never comes
        must not hold one of the web's places. The bytes; or the answer
        that ends the request (too large, too late, too many being read);
        or None when who sent it went away. Nothing is counted for the web
        by any of these."""
        declared = declared_length(headers)
        if declared is not None and declared > path_bytes(path):
            # Said to be too large for this path: not a byte of it is read.
            return too_large(path_bytes(path))
        # As large as it says, and no larger; saying nothing, as large as
        # its path may carry.
        most = most_bytes(path, declared)
        # Where it is read: by what it declares (G1); saying nothing, by
        # what its path may carry (H1).
        large = is_large(path, declared)
        counted = self.limits.mark()
        no_room = self.limits.starts_reading(method, path, client, counted, large)
        if no_room is not None:
            return no_room
        try:
            return await read_body(
                receive, most, self.body_wait_s, self.body_wait_most_s
            )
        except TimeoutError:
            return refuse(408, "http_error", BODY_TOO_LATE)
        finally:
            # Whatever became of the body: the room is free again.
            self.limits.stops_reading(client, large)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = Headers(scope=scope)
        if not self.rules.ours(headers.get("origin")):
            # A phone, the site, anyone: as before. The web key they may
            # send is not the phones' key, so `CheckAccess` refuses it.
            await self.app(scope, receive, send)
            return
        if scope["method"] == "OPTIONS" and "access-control-request-method" in headers:
            # Not counted with the requests: it has a wide limit of its own.
            asked_too_often = self.limits.preflight_refused(client_of(scope))
            await (asked_too_often or self.preflight())(scope, receive, send)
            return
        if not self.rules.allows(headers.get(KEY_HEADER)):
            # From the web app's origin, the web key and no other.
            refused = refuse(401, "unauthorized", WRONG_KEY)
            await refused(scope, receive, self.answering(send, no_cookies))
            return
        token = cookie_token(headers.getlist("cookie"))
        kept = [(k, v) for k, v in scope["headers"] if k != b"authorization"]
        if token is not None:
            kept.append((b"authorization", f"Bearer {token}".encode("ascii")))
        marked = {**scope, "headers": kept, WEB_MARK: True, WEB_TOKEN: token}

        def cookies(status: int) -> list[str]:
            method, path = scope["method"], scope["path"]
            # Signing out forgets the cookie whatever the API answers: on
            # a shared computer the next person must not find it, and a
            # page cannot delete it itself. A row the API could not delete
            # opens nothing without it, and ends on its own. Deleting the
            # account forgets it too.
            if method == "DELETE" and path == "/session":
                return [no_cookie()]
            if method == "DELETE" and path == "/me" and status < 300:
                return [no_cookie()]
            # The session lasts 90 days from its last use, the cookie from
            # when it was written: opening the app writes it again.
            if method == "GET" and path == "/me" and status == 200 and token:
                return [session_cookie(token)]
            return []

        # What the public key may reach, and how often (web_limits.py). A
        # «Sign out» stopped here forgets the cookie all the same.
        method, path, client = scope["method"], scope["path"], client_of(scope)
        if not self.limits.body_first(method, path):
            limited = self.limits.refused(method, path, client)
        else:
            # Work, or a stroke: the client's own counts, then its body,
            # and only then the counts of all the web.
            limited = self.limits.at_the_door(method, path, client)
            if limited is None:
                body = await self.body_of(headers, receive, method, path, client)
                if body is None:
                    return
                if isinstance(body, JSONResponse):
                    limited = body
                else:
                    limited = self.limits.admitted(method, path, client)
                    receive = given_once(body, receive)
                    del body
        if limited is not None:
            await limited(scope, receive, self.answering(send, cookies))
            return
        # When it was counted: what the API refuses is given back to the
        # minute it was counted in, and to no other.
        counted = self.limits.mark()
        if scope["method"] == "POST" and PROVIDER_SIGN_IN.fullmatch(scope["path"]):
            refused = refuse(503, "provider_unavailable", NO_PROVIDERS)
            await refused(scope, receive, self.answering(send, no_cookies))
            return

        answered = self.answering(send, cookies)

        async def answering(message: Message) -> None:
            # What the API made of the request: what it refused is given
            # back to the counts of all the web (web_limits.py).
            if message["type"] == "http.response.start":
                self.limits.answered(
                    scope["method"], scope["path"], message["status"], counted
                )
            await answered(message)

        if not (scope["method"] == "DELETE" and scope["path"] == "/session"):
            await self.app(marked, receive, answering)
            return
        # «Sign out» forgets the cookie even when the API fails with no
        # answer of its own, which would be written outside this
        # middleware, without the cookie and unreadable by the page. The
        # error then goes on to who logs it.
        started = False

        async def noting(message: Message) -> None:
            nonlocal started
            started = started or message["type"] == "http.response.start"
            await answering(message)

        try:
            await self.app(marked, receive, noting)
        except Exception:
            if not started:
                failed = refuse(500, "engine_error", SIGN_OUT_FAILED)
                await failed(scope, receive, answering)
            raise

    def preflight(self) -> Response:
        return Response(
            status_code=204,
            headers={
                "Access-Control-Allow-Origin": self.rules.origin,
                "Access-Control-Allow-Credentials": "true",
                "Access-Control-Allow-Methods": ALLOWED_METHODS,
                "Access-Control-Allow-Headers": ALLOWED_HEADERS,
                "Access-Control-Max-Age": str(PREFLIGHT_MAX_AGE_S),
                "Vary": "Origin",
            },
        )

    def answering(self, send: Send, cookies: Callable[[int], list[str]]) -> Send:
        """`send`, with what lets the web app's page, and no other, read
        the answer; `cookies` gives the Set-Cookie lines of a status."""

        async def answer(message: Message) -> None:
            if message["type"] == "http.response.start":
                message.setdefault("headers", [])
                headers = MutableHeaders(scope=message)
                # Never an origin copied from the request, never "*".
                headers["Access-Control-Allow-Origin"] = self.rules.origin
                headers["Access-Control-Allow-Credentials"] = "true"
                headers["Access-Control-Expose-Headers"] = EXPOSED_HEADERS
                headers.add_vary_header("Origin")
                # An account's answers, and the cookie some carry, are for
                # this browser now: no cache keeps them, on the way or on
                # the disk, after «Sign out». An answer that says how it
                # may be kept says so itself.
                if "cache-control" not in headers:
                    headers["Cache-Control"] = "no-store"
                for line in cookies(message["status"]):
                    headers.append("Set-Cookie", line)
            await send(message)

        return answer
