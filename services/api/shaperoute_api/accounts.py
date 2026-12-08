"""Accounts: sign up, sign in, who am I, sign out, delete (TASK-114,
ADR-0114, ADR-0115, docs/DATABASE.md).

Email and password. The password is kept only as an Argon2id hash and never
logged. Signing in gives the app a random 32-byte token, sent back as
"Authorization: Bearer <token>"; the database keeps only its SHA-256, so a
copy of it lets nobody in. A session ends 90 days after its last use, or when
the person signs out. Deleting the account deletes everything tied to it, at
once (ON DELETE CASCADE).

Routes, readings and the rest stay open: drawing needs no account. Without a
database (SHAPEROUTE_DATABASE_URL not set) the account endpoints answer 503
accounts_unavailable and nothing else changes.

Wrong passwords are limited per email address, in memory: after
MAX_FAILED_SIGN_INS in FAILED_WINDOW_S the next try gets 429 until the
oldest one is out of the window. The limit of the API on POSTs (access.py)
still applies on top.
"""

from __future__ import annotations

import hashlib
import logging
import math
import secrets
import threading
import time
from collections import deque
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID

import psycopg
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import APIRouter, Depends, FastAPI, Request, Response
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from psycopg import errors as pg_errors
from psycopg.rows import DictRow
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    field_validator,
    model_validator,
)

from shaperoute_api.db import Database
from shaperoute_api.schemas import ErrorBody, ErrorCode, ErrorDetail
from shaperoute_api.web_session import cookie_of, is_web, signed_in

log = logging.getLogger(__name__)

SESSION_DAYS = 90
# A session's last use is written at most this often: most requests of an
# account only read it (TASK-288). A session lasts as much longer, so it
# never ends sooner than SESSION_DAYS after its real last use.
USE_WRITTEN_EVERY = timedelta(hours=1)
# Expired sessions are deleted at most this often per process, on the next
# new session (TASK-573 part B, open_session).
SWEEP_EVERY = timedelta(days=1)
TOKEN_BYTES = 32
MIN_PASSWORD_LENGTH = 8
# Argon2 reads it all: a cap keeps a megabyte "password" from costing time.
MAX_PASSWORD_LENGTH = 128
MAX_EMAIL_LENGTH = 254
EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
USERNAME_PATTERN = r"^[A-Za-z0-9_.]{3,20}$"
# Wrong passwords for one email from one client, and from all of them
# (TASK-567 part C2), in FAILED_WINDOW_S.
MAX_FAILED_SIGN_INS = 5
MAX_FAILED_PER_EMAIL = 50
FAILED_WINDOW_S = 15 * 60

Role = Literal["user", "admin"]
# The languages of the app (TASK-210), for the texts of the emails (TASK-284).
Language = Literal["en", "de", "it", "es", "fr"]

NO_DATABASE = "Accounts are not set up on this server."
EMAIL_TAKEN = "An account with this email already exists: sign in instead."
USERNAME_TAKEN = "This username is taken: choose another one."
WRONG_CREDENTIALS = "Wrong email or password."
NOT_SIGNED_IN = "Sign in first: send the token in the Authorization header."
SESSION_EXPIRED = "The session has expired: sign in again."
TOO_YOUNG = "You must be at least 16 to sign up."
TOO_MANY_TRIES = "Too many wrong passwords: wait a few minutes and try again."


class AccountError(Exception):
    """An answer of the account endpoints other than success."""

    def __init__(
        self, status: int, code: ErrorCode, message: str, retry_after_s: int = 0
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.retry_after_s = retry_after_s


class SignUpRequestBody(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(max_length=MAX_EMAIL_LENGTH, pattern=EMAIL_PATTERN)
    password: str = Field(
        min_length=MIN_PASSWORD_LENGTH, max_length=MAX_PASSWORD_LENGTH
    )
    username: str = Field(pattern=USERNAME_PATTERN)
    # The "I am at least 16" box (ADR-0114, point 6): false is refused.
    at_least_16: bool
    # The box «Don't send me these emails» (TASK-284): false when it is
    # ticked; without it, «Email when I'm away» is on.
    away_email: StrictBool = True
    # The app's language, for the texts of the emails; English without it.
    language: Language | None = None

    @field_validator("email", mode="before")
    @classmethod
    def plain_email(cls, value: Any) -> Any:
        return value.strip().lower() if isinstance(value, str) else value


class SignInRequestBody(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(max_length=MAX_EMAIL_LENGTH)
    password: str = Field(max_length=MAX_PASSWORD_LENGTH)

    @field_validator("email", mode="before")
    @classmethod
    def plain_email(cls, value: Any) -> Any:
        return value.strip().lower() if isinstance(value, str) else value


# What the API reads of an account for its owner, in the order of UserBody.
def contest_wins_sql(user_column: str) -> str:
    """How many contests the account in `user_column` won (TASK-299,
    contests.py), as a subquery: the «Winner» badge of the profiles. A
    column of `users` as the queries of USER_COLUMNS name it."""
    return (
        "(SELECT count(*) FROM contests contest_row"
        f" WHERE contest_row.winner_user_id = {user_column})"
    )


# The wins before the switches: test_notifications.py reads the switches as
# the last three, and the alias of the one subquery (no comma in it).
USER_COLUMNS = (
    "id, email, username, role, created_at, bio, public_id, phone,"
    " email_confirmed, pending_email,"
    f" {contest_wins_sql('users.id')} AS contest_wins,"
    " notify_email, notify_push, notify_away"
)


class NotificationsBody(BaseModel):
    """The notification switches of «Settings»: «Email notifications» and
    «Push notifications» (TASK-185), off until their owner turns them on,
    and «Email when I'm away» (TASK-284), on until their owner turns it off
    (notifications.py)."""

    email: bool
    push: bool
    away: bool


class UserBody(BaseModel):
    """What the API tells an account about itself: never the password or a
    token. The others see only its profile (profiles.py)."""

    id: int
    email: str
    username: str
    role: Role
    created_at: datetime
    # The profile (TASK-116): the bio, empty without one, and the id the
    # others open the profile with (GET /users/{public_id}).
    bio: str
    public_id: UUID
    # The phone number (TASK-183), in E.164, or None without one: told to its
    # owner only, never part of a profile (contact.py).
    phone: str | None
    # Whether the owner opened the link sent to `email` (TASK-300), and
    # the address asked for in «Settings» that waits for its link, if any
    # (account_email.py): told to their owner only.
    email_confirmed: bool
    pending_email: str | None
    # The notification switches (TASK-185): told to their owner only.
    notifications: NotificationsBody
    # The contests won (TASK-299): the «Winner» badge, as the profile has
    # it; 0 for everyone until the first contest is closed.
    contest_wins: int = 0

    @model_validator(mode="before")
    @classmethod
    def switches_of_a_row(cls, value: Any) -> Any:
        """A row of `users` keeps the switches in three columns
        (USER_COLUMNS): here they become the object the app reads."""
        if isinstance(value, Mapping) and "notify_email" in value:
            row = dict(value)
            row["notifications"] = {
                "email": row.pop("notify_email"),
                "push": row.pop("notify_push"),
                "away": row.pop("notify_away"),
            }
            return row
        return value


class SessionBody(BaseModel):
    """The only answer that carries a token: the app keeps it in
    expo-secure-store and sends it back as a Bearer token."""

    token: str
    user: UserBody


def token_hash(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


def now_utc() -> datetime:
    return datetime.now(UTC)


def session_ended_before(now: datetime) -> datetime:
    """A session last used at or before this instant has expired: the
    bound of `Accounts.current_user` and of the sweep."""
    return now - timedelta(days=SESSION_DAYS) - USE_WRITTEN_EVERY


@dataclass
class SessionSweep:
    """When expired sessions were last deleted, one per Accounts.

    An expired session's row used to go only when its token came back
    (current_user); a phone reinstalled or lost never sends it again, and
    its row, with its device times, stayed forever. A new session, where the
    table grows, deletes every expired one at most once every SWEEP_EVERY
    (TASK-573 part B). They open nothing already, so a token swept answers
    not_signed_in instead of session_expired: the app treats the two alike
    (the session ended, sign in again)."""

    swept_at: datetime | None = None
    lock: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def due(self, now: datetime) -> bool:
        """True once every SWEEP_EVERY, and marks it done."""
        with self.lock:
            if self.swept_at is not None and now - self.swept_at < SWEEP_EVERY:
                return False
            self.swept_at = now
            return True


def open_session(
    conn: psycopg.Connection[DictRow],
    user_id: int,
    now: datetime,
    sweep: SessionSweep | None = None,
) -> str:
    """A new session of `user_id` in the transaction of `conn`: its token.
    Also for the sign-ins with Apple and Google (sign_in_providers.py).
    With a `sweep` that is due, also deletes everyone's expired sessions."""
    if sweep is not None and sweep.due(now):
        conn.execute(
            "DELETE FROM sessions WHERE last_used_at <= %s",
            (session_ended_before(now),),
        )
    token = secrets.token_urlsafe(TOKEN_BYTES)
    conn.execute(
        "INSERT INTO sessions (token_hash, user_id, created_at, last_used_at)"
        " VALUES (%s, %s, %s, %s)",
        (token_hash(token), user_id, now, now),
    )
    return token


class FailedSignIns:
    """Wrong passwords in the last `window_s` seconds, counted twice: per
    email and IP address of the client (`limit`), and per email whatever the
    client (`email_limit`). TASK-567 part C2: counted per email only, anyone
    who knew an address kept its owner out; the IP alone would let many
    machines guess on, hence the higher ceiling per email. `client` None is
    a check from a session already open (contact.py): counted on its own,
    and holding up every client of the email too, as before (guessing
    there is guessing here), since a stranger has no session to do it."""

    def __init__(
        self,
        limit: int = MAX_FAILED_SIGN_INS,
        window_s: float = FAILED_WINDOW_S,
        clock: Callable[[], float] = time.monotonic,
        email_limit: int = MAX_FAILED_PER_EMAIL,
    ) -> None:
        self._limit = limit
        self._email_limit = email_limit
        self._window_s = window_s
        self._clock = clock
        self._by_client: dict[tuple[str, str | None], deque[float]] = {}
        self._by_email: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def wait_s(self, email: str, client: str | None = None) -> float:
        """0 if the email may try from `client`, or the seconds before it
        may."""
        now = self._clock()
        with self._lock:
            return max(
                self._wait(self._by_client, (email, client), self._limit, now),
                self._wait(self._by_client, (email, None), self._limit, now),
                self._wait(self._by_email, email, self._email_limit, now),
            )

    def _wait(
        self, fails_of: dict[Any, deque[float]], key: Any, limit: int, now: float
    ) -> float:
        # Forget keys with no recent failure, so the dict does not grow.
        for other in [k for k, f in fails_of.items() if f[-1] <= now - self._window_s]:
            del fails_of[other]
        fails = fails_of.get(key)
        if fails is None:
            return 0.0
        while fails and fails[0] <= now - self._window_s:
            fails.popleft()
        if len(fails) < limit:
            return 0.0
        return fails[-limit] + self._window_s - now

    def failed(self, email: str, client: str | None = None) -> None:
        now = self._clock()
        with self._lock:
            self._by_client.setdefault((email, client), deque()).append(now)
            self._by_email.setdefault(email, deque()).append(now)

    def succeeded(self, email: str, client: str | None = None) -> None:
        """The right password from `client`: its count and the email's
        start again. Without a client (a reset of the password): every
        count of the email."""
        with self._lock:
            self._by_email.pop(email, None)
            if client is not None:
                self._by_client.pop((email, client), None)
                return
            for key in [k for k in self._by_client if k[0] == email]:
                del self._by_client[key]


@dataclass
class Accounts:
    """The accounts in the database."""

    database: Database
    now: Callable[[], datetime] = now_utc
    # Argon2id with the library's defaults (RFC 9106's second choice).
    hasher: PasswordHasher = field(default_factory=PasswordHasher)
    failed: FailedSignIns = field(default_factory=FailedSignIns)
    sweep: SessionSweep = field(default_factory=SessionSweep)

    def __post_init__(self) -> None:
        # Checked against when the email is unknown: the answer takes as long
        # as for a wrong password, and says nothing of who has an account.
        self._decoy = self.hasher.hash(secrets.token_urlsafe(16))

    def migrate(self) -> list[str]:
        return self.database.migrate()

    def sign_up(self, body: SignUpRequestBody) -> SessionBody:
        if not body.at_least_16:
            raise AccountError(422, "invalid_request", TOO_YOUNG)
        password_hash = self.hasher.hash(body.password)
        now = self.now()
        with self.database.connect() as conn:
            row = self.insert_user(
                conn,
                email=body.email,
                password_hash=password_hash,
                username=body.username,
                now=now,
                away_email=body.away_email,
                language=body.language,
            )
            token = self._open_session(conn, row["id"], now)
        return SessionBody(token=token, user=UserBody.model_validate(row))

    def insert_user(
        self,
        conn: psycopg.Connection[DictRow],
        *,
        email: str,
        password_hash: str,
        username: str,
        now: datetime,
        away_email: bool,
        language: Language | None,
        email_confirmed: bool = False,
    ) -> DictRow:
        """A new account, its box «I am at least 16» ticked now; 409 for an
        email or a username already taken. Its row, as USER_COLUMNS."""
        try:
            row = conn.execute(
                "INSERT INTO users"
                " (email, password_hash, username, confirmed_16_at, created_at,"
                " notify_away, language, email_confirmed)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s, %s)"
                f" RETURNING {USER_COLUMNS}",
                (
                    email,
                    password_hash,
                    username,
                    now,
                    now,
                    away_email,
                    language,
                    email_confirmed,
                ),
            ).fetchone()
        except pg_errors.UniqueViolation as exc:
            if exc.diag.constraint_name == "users_email_key":
                raise AccountError(409, "email_taken", EMAIL_TAKEN) from None
            raise AccountError(409, "username_taken", USERNAME_TAKEN) from None
        assert row is not None
        return row

    def unusable_password_hash(self) -> str:
        """The hash of 32 random bytes, thrown away: a password nobody
        knows, for an account opened with Apple or Google (TASK-322,
        ADR-0282). «Forgot password» still gives it one."""
        return self.hasher.hash(secrets.token_bytes(TOKEN_BYTES))

    def sign_in(
        self, body: SignInRequestBody, client: str | None = None
    ) -> SessionBody:
        """A session for the right password; the wrong ones counted per
        email and `client`, the IP address of the request (FailedSignIns)."""
        wait = self.failed.wait_s(body.email, client)
        if wait > 0:
            raise AccountError(
                429, "too_many_requests", TOO_MANY_TRIES, math.ceil(wait)
            )
        now = self.now()
        with self.database.connect() as conn:
            row = conn.execute(
                f"SELECT {USER_COLUMNS}, password_hash FROM users WHERE email = %s",
                (body.email,),
            ).fetchone()
            if not self._matches(row, body.password):
                self.failed.failed(body.email, client)
                raise AccountError(401, "wrong_credentials", WRONG_CREDENTIALS)
            assert row is not None
            self.failed.succeeded(body.email, client)
            if self.hasher.check_needs_rehash(row["password_hash"]):
                conn.execute(
                    "UPDATE users SET password_hash = %s WHERE id = %s",
                    (self.hasher.hash(body.password), row["id"]),
                )
            token = self._open_session(conn, row["id"], now)
        return SessionBody(token=token, user=UserBody.model_validate(row))

    def user_of(self, token: str) -> UserBody:
        """The account of a token, and its session used now; 401 if none.
        The use is written when the one written is USE_WRITTEN_EVERY old:
        otherwise nothing is written, and nothing waits for the disk."""
        now = self.now()
        with self.database.connect() as conn:
            row = conn.execute(
                "WITH valid AS ("
                " SELECT user_id FROM sessions"
                " WHERE token_hash = %(token)s AND last_used_at > %(ended)s),"
                " used AS ("
                " UPDATE sessions SET last_used_at = %(now)s"
                " WHERE token_hash = %(token)s AND last_used_at > %(ended)s"
                " AND last_used_at <= %(written)s)"
                f" SELECT {USER_COLUMNS}"
                " FROM users JOIN valid ON users.id = valid.user_id",
                {
                    "token": token_hash(token),
                    "now": now,
                    "ended": session_ended_before(now),
                    "written": now - USE_WRITTEN_EVERY,
                },
            ).fetchone()
            if row is not None:
                return UserBody.model_validate(row)
            # Gone or expired: an expired session is deleted, and said so.
            expired = conn.execute(
                "DELETE FROM sessions WHERE token_hash = %s RETURNING 1",
                (token_hash(token),),
            ).fetchone()
        if expired is not None:
            raise AccountError(401, "session_expired", SESSION_EXPIRED)
        raise AccountError(401, "not_signed_in", NOT_SIGNED_IN)

    def sign_out(self, token: str) -> None:
        with self.database.connect() as conn:
            conn.execute(
                "DELETE FROM sessions WHERE token_hash = %s", (token_hash(token),)
            )

    def delete(self, user_id: int) -> None:
        """The account and everything tied to it (ADR-0114, point 7)."""
        with self.database.connect() as conn:
            conn.execute("DELETE FROM users WHERE id = %s", (user_id,))

    def _matches(self, row: DictRow | None, password: str) -> bool:
        stored = self._decoy if row is None else row["password_hash"]
        try:
            self.hasher.verify(stored, password)
        except (VerificationError, InvalidHashError):
            return False
        return row is not None

    def _open_session(
        self, conn: psycopg.Connection[DictRow], user_id: int, now: datetime
    ) -> str:
        # A method of its own: test_connection_pool.py breaks it on purpose.
        return open_session(conn, user_id, now, self.sweep)


bearer = HTTPBearer(auto_error=False, description="The token of POST /session.")
Credentials = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]


def accounts_of(request: Request) -> Accounts:
    accounts: Accounts | None = request.app.state.accounts
    if accounts is None:
        raise AccountError(503, "accounts_unavailable", NO_DATABASE)
    return accounts


def token_of(credentials: Credentials) -> str:
    if credentials is None:
        raise AccountError(401, "not_signed_in", NOT_SIGNED_IN)
    return credentials.credentials


def current_user(
    accounts: Annotated[Accounts, Depends(accounts_of)],
    token: Annotated[str, Depends(token_of)],
) -> UserBody:
    """For the endpoints that need an account: `user = Depends(current_user)`."""
    return accounts.user_of(token)


def session_answer(
    request: Request, accounts: Accounts, session: SessionBody, status: int
) -> SessionBody | JSONResponse:
    """What a sign in answers. A phone gets the token in the body, as ever.
    The web app (web_session.py, TASK-594 part S) gets it in a cookie no
    script can read, and the account alone in the body."""
    if not is_web(request.scope):
        return session
    # A browser has one cookie, so one session: the one it came with ends
    # now that the new one is made. A copy of the old cookie opens nothing.
    # At best: the new session is made, and is answered whatever happens
    # to the old row, which ends on its own if it cannot be deleted now.
    before = cookie_of(request.scope)
    if before is not None and before != session.token:
        try:
            accounts.sign_out(before)
        except Exception:
            log.warning("the session a browser had was not ended", exc_info=True)
    user = session.user.model_dump(mode="json")
    return signed_in(session.token, user, status, SESSION_DAYS)


ACCOUNT_ERRORS: dict[int | str, dict[str, Any]] = {
    status: {"model": ErrorBody} for status in (401, 409, 422, 429, 503)
}


def account_routes() -> APIRouter:
    router = APIRouter(tags=["accounts"], responses=ACCOUNT_ERRORS)

    # Signing up signs in: the answer is the same as POST /session.
    @router.post("/accounts", status_code=201, response_model=SessionBody)
    def sign_up(
        request: Request,
        body: SignUpRequestBody,
        accounts: Annotated[Accounts, Depends(accounts_of)],
    ) -> SessionBody | JSONResponse:
        session = accounts.sign_up(body)
        # What follows a new account: the email that confirms its address
        # (account_email.py). None of them keeps the account from being made.
        welcoming: list[Callable[[UserBody, Language | None], None]] = (
            request.app.state.after_sign_up
        )
        for welcome in welcoming:
            welcome(session.user, body.language)
        return session_answer(request, accounts, session, 201)

    @router.post("/session", response_model=SessionBody)
    def sign_in(
        request: Request,
        body: SignInRequestBody,
        accounts: Annotated[Accounts, Depends(accounts_of)],
    ) -> SessionBody | JSONResponse:
        # The client's own address behind Caddy (FORWARDED_ALLOW_IPS).
        client = request.client.host if request.client else None
        return session_answer(request, accounts, accounts.sign_in(body, client), 200)

    # Only this phone's session: the others stay signed in.
    @router.delete("/session", status_code=204)
    def sign_out(
        accounts: Annotated[Accounts, Depends(accounts_of)],
        token: Annotated[str, Depends(token_of)],
    ) -> Response:
        accounts.user_of(token)
        accounts.sign_out(token)
        return Response(status_code=204)

    @router.get("/me")
    def me(user: Annotated[UserBody, Depends(current_user)]) -> UserBody:
        return user

    @router.delete("/me", status_code=204)
    def delete_me(
        request: Request,
        accounts: Annotated[Accounts, Depends(accounts_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> Response:
        # What the account has outside this database goes first: the access
        # an athlete gave on Strava (strava.py). Each sees to its own
        # failures: none of them keeps the account from being deleted.
        leaving: list[Callable[[int], None]] = request.app.state.before_account_delete
        for leave in leaving:
            leave(user.id)
        accounts.delete(user.id)
        return Response(status_code=204)

    return router


def account_answer(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, AccountError)
    detail = ErrorDetail(code=exc.code, message=exc.message)
    headers = {"Retry-After": str(exc.retry_after_s)} if exc.retry_after_s else None
    return JSONResponse(
        status_code=exc.status,
        content=ErrorBody(error=detail).model_dump(),
        headers=headers,
    )


def install_accounts(app: FastAPI, accounts: Accounts | None) -> None:
    """The account endpoints and their errors; `accounts` None: 503."""
    app.state.accounts = accounts
    app.state.before_account_delete = []
    app.state.after_sign_up = []
    app.add_exception_handler(AccountError, account_answer)
    app.include_router(account_routes())
