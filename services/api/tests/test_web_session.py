"""MuW in a browser (TASK-594 part S, ADR-0460): the session in a cookie no
script reads, for the web app's origin alone; the phones exactly as before;
nothing at all without SHAPEROUTE_WEB_API_KEY."""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Any, cast

import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from starlette.middleware.base import BaseHTTPMiddleware

from shaperoute_api import __main__ as entry
from shaperoute_api import accounts as accounts_module
from shaperoute_api.access import (
    KEY_HEADER,
    KEY_VARIABLE,
    MIN_KEY_LENGTH,
    WEB_MARK,
    Access,
    CheckAccess,
    from_web,
    protect,
)
from shaperoute_api.accounts import (
    SESSION_DAYS,
    AccountError,
    Accounts,
    SessionBody,
    SignInRequestBody,
    SignUpRequestBody,
    UserBody,
    install_accounts,
)
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.web_session import (
    ALLOWED_HEADERS,
    COOKIE,
    COOKIE_DAYS,
    NO_PROVIDERS,
    TOKEN,
    WEB_KEY_VARIABLE,
    WEB_ORIGIN,
    WEB_TOKEN,
    WebAccess,
    WebSession,
    WebSessionConfigError,
    cookie_of,
    cookie_token,
    install_web_session,
    is_web,
    no_cookie,
    session_cookie,
)

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
UNUSED = FileSource(REPO / "unused.graphml")
KEY = "the-phones-own-test-key"
WEB_KEY = "the-web-apps-test-key"
PASSWORD = "correct horse battery"
SITE = "https://getmuw.app"


def _load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


USER = UserBody.model_validate(_load("session.json")["user"])
SIGN_UP = _load("sign-up-request.json")
SIGN_IN = {"email": SIGN_UP["email"], "password": PASSWORD}
BAD_SIGN_IN = {**SIGN_IN, "password": "not the password"}
WEB = {KEY_HEADER: WEB_KEY, "Origin": WEB_ORIGIN}
PHONE = {KEY_HEADER: KEY}


class FakeAccounts:
    """The accounts of accounts.py without a database: one account, and
    the sessions it has open, in the order their tokens were made."""

    def __init__(self) -> None:
        self.sessions: list[str] = []
        self.made = 0
        self.deleted = False

    def _open(self) -> SessionBody:
        self.made += 1
        token = f"tok{self.made:040d}"
        self.sessions.append(token)
        return SessionBody(token=token, user=USER)

    def sign_up(self, body: SignUpRequestBody) -> SessionBody:
        return self._open()

    def sign_in(
        self, body: SignInRequestBody, client: str | None = None
    ) -> SessionBody:
        if body.password != PASSWORD:
            raise AccountError(401, "wrong_credentials", "Wrong email or password.")
        return self._open()

    def user_of(self, token: str) -> UserBody:
        if token not in self.sessions:
            raise AccountError(401, "session_expired", "The session has expired.")
        return USER

    def sign_out(self, token: str) -> None:
        # As the DELETE of accounts.py: a token of no session ends nothing.
        self.sessions = [kept for kept in self.sessions if kept != token]

    def delete(self, user_id: int) -> None:
        self.sessions.clear()
        self.deleted = True


def api(
    web: WebAccess | None,
    fake: FakeAccounts | None = None,
    access: Access | None = None,
) -> TestClient:
    """The account endpoints behind the key, as create_app puts them; with
    `web` None, the API of before this task."""
    return TestClient(small_app(web, fake or FakeAccounts(), access))


def small_app(
    web: WebAccess | None, fake: FakeAccounts | None, access: Access | None = None
) -> FastAPI:
    app = FastAPI()
    protect(app, access or Access(key=KEY, posts_per_minute=0))
    if web is not None:
        install_web_session(app, web)
    install_accounts(app, cast(Accounts | None, fake))
    return app


def on() -> WebAccess:
    return WebAccess(key=WEB_KEY)


def cookie(token: str) -> dict[str, str]:
    return {"Cookie": f"{COOKIE}={token}"}


def code(answer: Any) -> str:
    return str(answer.json()["error"]["code"])


def set_cookies(answer: Any) -> list[str]:
    return list(answer.headers.get_list("set-cookie"))


@pytest.fixture(autouse=True)
def no_keys_in_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in (KEY_VARIABLE, WEB_KEY_VARIABLE, "SHAPEROUTE_RATE_LIMIT"):
        monkeypatch.delenv(name, raising=False)


# --- The settings ---


def test_without_the_variable_the_web_is_off() -> None:
    assert WebAccess.from_env({}).on is False
    assert WebAccess.from_env({WEB_KEY_VARIABLE: "   "}).on is False
    assert WebAccess().ours(WEB_ORIGIN) is False
    assert WebAccess().allows(None) is False
    assert WebAccess().allows("") is False


def test_the_web_key_comes_from_the_environment() -> None:
    web = WebAccess.from_env({WEB_KEY_VARIABLE: f" {WEB_KEY} ", KEY_VARIABLE: KEY})
    assert web == WebAccess(key=WEB_KEY)
    assert web.on and web.origin == WEB_ORIGIN
    assert web.allows(WEB_KEY)
    assert not web.allows(KEY)
    assert not web.allows(WEB_KEY + "x")
    assert not web.allows(None)


def test_a_short_web_key_is_refused() -> None:
    with pytest.raises(WebSessionConfigError, match=WEB_KEY_VARIABLE):
        WebAccess.from_env({WEB_KEY_VARIABLE: "x" * (MIN_KEY_LENGTH - 1)})


def test_the_phones_key_cannot_be_the_public_one() -> None:
    with pytest.raises(WebSessionConfigError, match="must not be"):
        WebAccess.from_env({WEB_KEY_VARIABLE: KEY, KEY_VARIABLE: KEY})


NOT_THE_WEB_APP = [
    None,
    "",
    "null",
    "http://app.getmuw.app",
    "https://app.getmuw.app/",
    "https://APP.getmuw.app",
    "https://app.getmuw.app:443",
    "https://getmuw.app",
    "https://api.getmuw.app",
    "https://evil.app.getmuw.app",
    "https://app.getmuw.app.evil.example",
    "https://app.getmuw.app https://evil.example",
    "*",
]


@pytest.mark.parametrize("origin", NOT_THE_WEB_APP)
def test_only_the_exact_origin_is_the_web_apps(origin: str | None) -> None:
    assert on().ours(origin) is False
    assert on().ours(WEB_ORIGIN) is True


@pytest.mark.parametrize("origin", NOT_THE_WEB_APP)
@pytest.mark.parametrize("method", ["GET", "DELETE"])
def test_a_near_miss_of_the_origin_opens_nothing(
    method: str, origin: str | None
) -> None:
    # The same list through the API: the web key, a good cookie, and an
    # origin that is almost the web app's.
    client, fake, token = signed_in_web()
    sent = {KEY_HEADER: WEB_KEY, **cookie(token)}
    if origin is not None:
        sent["Origin"] = origin
    for path in ("/me", "/session"):
        answer = client.request(method, path, headers=sent)
        assert (answer.status_code, code(answer)) == (401, "unauthorized")
        assert "access-control-allow-origin" not in answer.headers
        assert set_cookies(answer) == []
    assert fake.sessions == [token] and fake.deleted is False


def test_the_origin_is_the_one_the_user_chose() -> None:
    assert WEB_ORIGIN == "https://app.getmuw.app"


# --- The cookie ---


def test_the_cookie_is_one_no_script_and_no_other_site_gets() -> None:
    parts = session_cookie("t" * 43).split("; ")
    assert parts[0] == f"{COOKIE}={'t' * 43}"
    assert set(parts[1:]) == {
        f"Max-Age={90 * 24 * 60 * 60}",
        "Path=/",
        "Secure",
        "HttpOnly",
        "SameSite=Strict",
    }
    # `__Host-`: the browser refuses it with a Domain, or without Secure
    # and Path=/. So no sibling host can write it or read it.
    assert COOKIE.startswith("__Host-")
    assert "domain" not in session_cookie("t" * 43).lower()


def test_the_cookie_lasts_as_the_session_does() -> None:
    # The user's choice (2026-12-09): 90 days, as on the phone.
    assert COOKIE_DAYS == SESSION_DAYS == 90


def test_forgetting_the_cookie_keeps_its_attributes() -> None:
    assert no_cookie() == (
        f"{COOKIE}=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict"
    )


def test_the_token_of_a_cookie_header() -> None:
    token = "A-b_" + "9" * 39
    assert cookie_token([f"{COOKIE}={token}"]) == token
    assert cookie_token([f"theme=dark; {COOKIE}={token}; other=1"]) == token
    assert cookie_token(["theme=dark", f"{COOKIE}={token}"]) == token
    assert cookie_token([]) is None
    assert cookie_token(["theme=dark"]) is None
    # Not the shape of a token: never a header.
    assert cookie_token([f"{COOKIE}=short"]) is None
    assert cookie_token([f"{COOKIE}={token} x"]) is None
    assert cookie_token([f"{COOKIE}={token}\r\nX-Evil: 1"]) is None
    assert cookie_token([f"{COOKIE}="]) is None
    # Two of ours: neither.
    assert cookie_token([f"{COOKIE}={token}; {COOKIE}={'z' * 43}"]) is None
    # A name that only ends like ours is another cookie.
    assert cookie_token([f"x{COOKIE}={token}"]) is None
    assert cookie_token([f"muw-session={token}"]) is None


@pytest.mark.parametrize("byte", ["\xa0", "\x85", "\x1f", "\x0b", "\x0c", "\x1c"])
def test_a_cookie_named_almost_as_ours_is_not_ours(byte: str) -> None:
    # A browser does not hold such a name to the rules of `__Host-`: a
    # sibling host may write it for the whole domain. Python's strip()
    # would take the byte off and read the cookie as ours.
    token = "t" * 43
    assert (byte + COOKIE).strip() == COOKIE
    assert cookie_token([f"{byte}{COOKIE}={token}"]) is None
    assert cookie_token([f"{COOKIE}{byte}={token}"]) is None
    assert cookie_token([f"a=1; {byte}{COOKIE}={token}"]) is None
    assert cookie_token([f"{COOKIE}={byte}{token}"]) is None
    # Beside the real one it changes nothing: one cookie of ours, as before.
    assert cookie_token([f"{byte}{COOKIE}={'z' * 43}; {COOKIE}={token}"]) == token
    # The blanks a browser does send between cookies are still taken off.
    assert cookie_token([f"a=1;\t {COOKIE}={token} "]) == token


def test_a_planted_cookie_signs_nobody_in_and_nobody_out() -> None:
    # Through the API, as raw bytes: the planted cookie alone is no session;
    # beside the real one, the real one still is.
    client, fake, token = signed_in_web()
    other = fake.sign_in(SignInRequestBody(**SIGN_IN)).token
    web = [(k.encode(), v.encode()) for k, v in WEB.items()]
    planted = b"\xa0" + COOKIE.encode() + b"=" + other.encode()
    alone = client.get("/me", headers=[*web, (b"cookie", planted)])
    assert (alone.status_code, code(alone)) == (401, "not_signed_in")
    both = planted + b"; " + COOKIE.encode() + b"=" + token.encode()
    out = client.delete("/session", headers=[*web, (b"cookie", both)])
    assert out.status_code == 204
    assert fake.sessions == [other]


def test_a_token_of_accounts_has_the_shape_of_the_cookie() -> None:
    import secrets

    made = secrets.token_urlsafe(accounts_module.TOKEN_BYTES)
    assert TOKEN.fullmatch(made) is not None


# --- Signing in from the browser ---


def test_the_browser_asks_first_and_the_web_app_gets_a_yes() -> None:
    answer = api(on()).options(
        "/session",
        headers={
            "Origin": WEB_ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "x-api-key,content-type",
        },
    )
    # No key: a browser sends none with this question.
    assert answer.status_code == 204
    assert answer.headers["access-control-allow-origin"] == WEB_ORIGIN
    assert answer.headers["access-control-allow-credentials"] == "true"
    assert "DELETE" in answer.headers["access-control-allow-methods"]
    assert answer.headers["access-control-allow-headers"] == ALLOWED_HEADERS
    assert answer.headers["vary"] == "Origin"
    assert set_cookies(answer) == []


def test_a_page_may_never_send_a_bearer_token() -> None:
    assert "authorization" not in ALLOWED_HEADERS.lower()
    assert "x-api-key" in ALLOWED_HEADERS.lower()


@pytest.mark.parametrize("origin", [SITE, "https://evil.example", "null"])
def test_another_site_asking_first_gets_what_it_got_before(origin: str) -> None:
    asked = {"Origin": origin, "Access-Control-Request-Method": "POST"}
    now, before = api(on()).options("/session", headers=asked), api(None).options(
        "/session", headers=asked
    )
    assert now.status_code == before.status_code == 401
    assert now.content == before.content
    assert dict(now.headers) == dict(before.headers)
    assert "access-control-allow-origin" not in now.headers


@pytest.mark.parametrize(
    ("path", "body", "status"),
    [("/session", SIGN_IN, 200), ("/accounts", SIGN_UP, 201)],
)
def test_signing_in_from_the_web_puts_the_token_in_the_cookie_alone(
    path: str, body: dict[str, Any], status: int
) -> None:
    fake = FakeAccounts()
    answer = api(on(), fake).post(path, json=body, headers=WEB)
    assert answer.status_code == status
    (token,) = fake.sessions
    assert answer.json() == {"user": USER.model_dump(mode="json")}
    # Nowhere a script can read: not the body, not a header it sees.
    assert token not in answer.text
    assert set_cookies(answer) == [session_cookie(token, SESSION_DAYS)]
    assert answer.headers["cache-control"] == "no-store"
    assert answer.headers["access-control-allow-origin"] == WEB_ORIGIN
    assert answer.headers["access-control-allow-credentials"] == "true"
    assert "set-cookie" not in answer.headers["access-control-expose-headers"].lower()
    assert "Origin" in answer.headers["vary"]


def test_a_wrong_password_from_the_web_reads_as_on_a_phone() -> None:
    wrong = {**SIGN_IN, "password": "not the password"}
    web = api(on()).post("/session", json=wrong, headers=WEB)
    phone = api(on()).post("/session", json=wrong, headers=PHONE)
    assert web.status_code == phone.status_code == 401
    assert web.json() == phone.json()
    assert set_cookies(web) == []
    # The page can read why: the answer is for its origin.
    assert web.headers["access-control-allow-origin"] == WEB_ORIGIN


# --- The cookie is the way in, from the web app alone ---


def signed_in_web() -> tuple[TestClient, FakeAccounts, str]:
    fake = FakeAccounts()
    client = api(on(), fake)
    assert client.post("/session", json=SIGN_IN, headers=WEB).status_code == 200
    return client, fake, fake.sessions[0]


def test_the_cookie_opens_the_account_from_the_web_app() -> None:
    client, _, token = signed_in_web()
    me = client.get("/me", headers={**WEB, **cookie(token)})
    assert me.status_code == 200
    assert me.json() == USER.model_dump(mode="json")
    assert me.headers["access-control-allow-origin"] == WEB_ORIGIN


def test_opening_the_app_writes_the_cookie_again() -> None:
    # 90 days from the last use, as the session: not from the sign in.
    client, _, token = signed_in_web()
    me = client.get("/me", headers={**WEB, **cookie(token)})
    assert set_cookies(me) == [session_cookie(token)]
    # Only there, and only for a session that is one.
    assert set_cookies(client.get("/me", headers={**WEB, **cookie("x" * 43)})) == []
    assert set_cookies(client.get("/me", headers=WEB)) == []
    assert set_cookies(client.get("/nowhere", headers={**WEB, **cookie(token)})) == []


def test_without_the_cookie_the_web_app_is_not_signed_in() -> None:
    client, _, _ = signed_in_web()
    answer = client.get("/me", headers=WEB)
    assert (answer.status_code, code(answer)) == (401, "not_signed_in")


def test_in_a_browser_a_bearer_token_is_not_a_way_in() -> None:
    # A token a script could hold opens nothing from the web: the header
    # is dropped, with or without a cookie beside it.
    client, fake, token = signed_in_web()
    bearer = {"Authorization": f"Bearer {token}"}
    alone = client.get("/me", headers={**WEB, **bearer})
    assert (alone.status_code, code(alone)) == (401, "not_signed_in")
    other = fake.sign_in(SignInRequestBody(**SIGN_IN)).token
    both = client.delete("/session", headers={**WEB, **bearer, **cookie(other)})
    assert both.status_code == 204
    assert fake.sessions == [token]


@pytest.mark.parametrize(
    "headers",
    [
        # The phones' key: a phone has no cookie, and none is read.
        {KEY_HEADER: KEY},
        {KEY_HEADER: KEY, "Origin": SITE},
        # The web key from anywhere but the web app: it opens nothing.
        {KEY_HEADER: WEB_KEY},
        {KEY_HEADER: WEB_KEY, "Origin": SITE},
        {KEY_HEADER: WEB_KEY, "Origin": "https://evil.example"},
        {KEY_HEADER: WEB_KEY, "Origin": "null"},
        {KEY_HEADER: WEB_KEY, "Origin": WEB_ORIGIN + "/"},
        # The web app's origin with another key, or none.
        {KEY_HEADER: KEY, "Origin": WEB_ORIGIN},
        {"Origin": WEB_ORIGIN},
    ],
)
@pytest.mark.parametrize("method", ["GET", "DELETE"])
def test_the_cookie_is_read_from_the_web_app_alone(
    method: str, headers: dict[str, str]
) -> None:
    client, fake, token = signed_in_web()
    path = "/me"
    answer = client.request(method, path, headers={**headers, **cookie(token)})
    assert answer.status_code == 401
    assert code(answer) in {"unauthorized", "not_signed_in"}
    # Nothing was done in the account's name, and the cookie stays.
    assert fake.sessions == [token] and fake.deleted is False
    assert set_cookies(answer) == []


def test_a_request_another_site_makes_the_browser_send_changes_nothing() -> None:
    # CSRF: the cookie travels (the showcase is "same site"), the origin is
    # not the web app's, so the cookie is not read.
    client, fake, token = signed_in_web()
    for origin in (SITE, "https://evil.example"):
        for key in (WEB_KEY, KEY):
            sent = {KEY_HEADER: key, "Origin": origin, **cookie(token)}
            assert client.delete("/session", headers=sent).status_code == 401
            assert client.delete("/me", headers=sent).status_code == 401
    assert fake.sessions == [token] and fake.deleted is False


def test_from_the_web_apps_origin_only_the_web_key_passes() -> None:
    for key in (KEY, "wrong", ""):
        answer = api(on()).get("/me", headers={KEY_HEADER: key, "Origin": WEB_ORIGIN})
        assert (answer.status_code, code(answer)) == (401, "unauthorized")
        # Readable by the page, so the app can say what went wrong.
        assert answer.headers["access-control-allow-origin"] == WEB_ORIGIN


def test_the_answer_never_copies_an_origin_or_a_star() -> None:
    client, _, token = signed_in_web()
    for origin in (SITE, "https://evil.example", "null"):
        for key in (WEB_KEY, KEY):
            answer = client.get("/me", headers={KEY_HEADER: key, "Origin": origin})
            assert "access-control-allow-origin" not in answer.headers
            assert "access-control-allow-credentials" not in answer.headers
    ours = client.get("/me", headers={**WEB, **cookie(token)})
    assert ours.headers.get_list("access-control-allow-origin") == [WEB_ORIGIN]


# --- Signing out, deleting ---


def test_signing_out_ends_the_session_and_forgets_the_cookie() -> None:
    client, fake, token = signed_in_web()
    answer = client.delete("/session", headers={**WEB, **cookie(token)})
    assert answer.status_code == 204
    # The row and the cookie: nothing else is forgotten (the user's choice,
    # 2026-12-09: what the app kept in the browser stays).
    assert fake.sessions == []
    assert set_cookies(answer) == [no_cookie()]
    again = client.get("/me", headers={**WEB, **cookie(token)})
    assert (again.status_code, code(again)) == (401, "session_expired")


def test_signing_out_of_an_ended_session_forgets_the_cookie_too() -> None:
    client, _, _ = signed_in_web()
    answer = client.delete("/session", headers={**WEB, **cookie("x" * 43)})
    assert answer.status_code == 401
    assert set_cookies(answer) == [no_cookie()]


def test_signing_out_ends_this_browser_alone() -> None:
    client, fake, token = signed_in_web()
    phone = client.post("/session", json=SIGN_IN, headers=PHONE).json()["token"]
    client.delete("/session", headers={**WEB, **cookie(token)})
    assert fake.sessions == [phone]


def test_deleting_the_account_forgets_the_cookie() -> None:
    client, fake, token = signed_in_web()
    answer = client.delete("/me", headers={**WEB, **cookie(token)})
    assert answer.status_code == 204 and fake.deleted
    assert set_cookies(answer) == [no_cookie()]
    refused = client.delete("/me", headers={**WEB, **cookie(token)})
    assert refused.status_code == 401
    assert set_cookies(refused) == []


# --- What the security review of #2241 asked for ---


def test_a_browsers_answers_are_kept_by_no_cache() -> None:
    client, _, token = signed_in_web()
    web = {**WEB, **cookie(token)}
    answers = [
        client.get("/me", headers=web),
        client.get("/me", headers=WEB),
        client.get("/nowhere", headers=web),
        client.post("/session", json=BAD_SIGN_IN, headers=WEB),
        client.get("/me", headers={KEY_HEADER: "wrong", "Origin": WEB_ORIGIN}),
        client.post("/session/apple", json={}, headers=WEB),
        client.delete("/me", headers=web),
        client.delete("/session", headers=web),
    ]
    assert [a.status_code for a in answers] == [200, 401, 404, 401, 401, 503, 204, 401]
    for answer in answers:
        assert answer.headers["cache-control"] == "no-store", answer.url
    # A phone's answers say nothing about caches, as before.
    assert "cache-control" not in client.get("/me", headers=PHONE).headers


def test_an_answer_that_says_how_to_be_kept_is_left_alone() -> None:
    app = small_app(on(), FakeAccounts())

    @app.get("/kept")
    def kept() -> Any:
        from fastapi.responses import JSONResponse

        return JSONResponse({}, headers={"Cache-Control": "private, max-age=60"})

    answer = TestClient(app).get("/kept", headers=WEB)
    assert answer.headers.get_list("cache-control") == ["private, max-age=60"]


def test_signing_in_again_ends_the_session_the_browser_had() -> None:
    client, fake, token = signed_in_web()
    again = client.post("/session", json=SIGN_IN, headers={**WEB, **cookie(token)})
    assert again.status_code == 200
    (new,) = fake.sessions
    assert new != token and set_cookies(again) == [session_cookie(new)]
    # So does signing up from a browser that was signed in.
    client.post("/accounts", json=SIGN_UP, headers={**WEB, **cookie(new)})
    assert len(fake.sessions) == 1 and new not in fake.sessions


def test_signing_in_is_answered_even_if_the_old_session_cannot_be_ended(
    caplog: pytest.LogCaptureFixture,
) -> None:
    # The new session is made: an error here would leave the page with no
    # cookie, and a sign up tried again would find the email taken.
    client, fake, token = signed_in_web()

    def broken(_: str) -> None:
        raise psycopg.OperationalError("the database is busy")

    fake.sign_out = broken  # type: ignore[method-assign]
    for path, body, status in (("/session", SIGN_IN, 200), ("/accounts", SIGN_UP, 201)):
        with caplog.at_level(logging.WARNING, logger="shaperoute_api.accounts"):
            again = client.post(path, json=body, headers={**WEB, **cookie(token)})
        assert again.status_code == status
        assert set_cookies(again) == [session_cookie(fake.sessions[-1])]
    assert "was not ended" in caplog.text
    # Neither token in the log.
    assert not any(kept in caplog.text for kept in fake.sessions)


def test_signing_out_forgets_the_cookie_when_the_api_fails_without_an_answer() -> None:
    fake = FakeAccounts()

    def broken(_: str) -> UserBody:
        raise RuntimeError("no handler knows this")

    fake.user_of = broken  # type: ignore[method-assign]
    app = small_app(on(), fake)
    client = TestClient(app, raise_server_exceptions=False)
    sent = {**WEB, **cookie("t" * 43)}
    out = client.delete("/session", headers=sent)
    assert (out.status_code, code(out)) == (500, "engine_error")
    assert set_cookies(out) == [no_cookie()]
    assert out.headers["access-control-allow-origin"] == WEB_ORIGIN
    assert out.headers["cache-control"] == "no-store"
    # The error still reaches who logs it.
    with pytest.raises(RuntimeError):
        TestClient(app).delete("/session", headers=sent)
    # Only signing out: elsewhere the browser stays signed in.
    assert set_cookies(client.get("/me", headers=sent)) == []
    # And a phone's failure is answered as before, with no cookie at all.
    phone = client.delete(
        "/session", headers={**PHONE, "Authorization": f"Bearer {'t' * 43}"}
    )
    assert phone.status_code == 500 and set_cookies(phone) == []


def test_a_wrong_password_ends_no_session() -> None:
    client, fake, token = signed_in_web()
    wrong = client.post("/session", json=BAD_SIGN_IN, headers={**WEB, **cookie(token)})
    assert wrong.status_code == 401 and set_cookies(wrong) == []
    assert fake.sessions == [token]


def test_a_phone_signing_in_ends_no_other_session() -> None:
    # A cookie beside a phone's sign in is not read, so nothing ends.
    client, fake, token = signed_in_web()
    client.post("/session", json=SIGN_IN, headers={**PHONE, **cookie(token)})
    assert len(fake.sessions) == 2 and token in fake.sessions


def test_the_cookie_a_request_came_with_is_told_to_the_web_alone() -> None:
    assert cookie_of({"type": "http", WEB_MARK: True, WEB_TOKEN: "t"}) == "t"
    assert cookie_of({"type": "http", WEB_MARK: True, WEB_TOKEN: None}) is None
    assert cookie_of({"type": "http", WEB_MARK: True}) is None
    assert cookie_of({"type": "http", WEB_TOKEN: "t"}) is None


def test_signing_out_forgets_the_cookie_even_when_the_api_cannot_answer() -> None:
    # A shared computer: the next person must not find the cookie, and the
    # page cannot delete it itself.
    client = TestClient(small_app(on(), None))
    answer = client.delete("/session", headers={**WEB, **cookie("t" * 43)})
    assert (answer.status_code, code(answer)) == (503, "accounts_unavailable")
    assert set_cookies(answer) == [no_cookie()]
    # Not so for the rest: a 503 on /me keeps the browser signed in.
    assert set_cookies(client.delete("/me", headers={**WEB, **cookie("t" * 43)})) == []
    assert set_cookies(client.get("/me", headers={**WEB, **cookie("t" * 43)})) == []


def test_two_authorization_headers_from_a_page_are_both_dropped() -> None:
    client, fake, token = signed_in_web()
    web = list(WEB.items())
    twice = [("Authorization", f"Bearer {token}"), ("Authorization", "Bearer x")]
    alone = client.get("/me", headers=[*web, *twice])
    assert (alone.status_code, code(alone)) == (401, "not_signed_in")
    other = fake.sign_in(SignInRequestBody(**SIGN_IN)).token
    both = client.delete(
        "/session", headers=[*web, *twice, ("Cookie", f"{COOKIE}={other}")]
    )
    assert both.status_code == 204 and fake.sessions == [token]


def test_two_cookie_headers_are_read_as_one() -> None:
    client, fake, token = signed_in_web()
    web = list(WEB.items())
    apart = [("Cookie", "theme=dark"), ("Cookie", f"{COOKIE}={token}")]
    assert client.get("/me", headers=[*web, *apart]).status_code == 200
    other = fake.sign_in(SignInRequestBody(**SIGN_IN)).token
    two = [("Cookie", f"{COOKIE}={token}"), ("Cookie", f"{COOKIE}={other}")]
    answer = client.get("/me", headers=[*web, *two])
    # Two cookies of ours: neither is believed.
    assert (answer.status_code, code(answer)) == (401, "not_signed_in")


SESSION_ROUTES = {
    ("POST", "/accounts"),
    ("POST", "/session"),
    ("POST", "/session/{provider}"),
}


def token_answers(app: FastAPI) -> set[tuple[str, str]]:
    """The endpoints of `app` whose answer, as its contract declares it,
    has a property named `token`, at any depth."""
    contract = app.openapi()
    bodies: dict[str, Any] = contract["components"]["schemas"]

    def named(part: Any) -> set[str]:
        """The bodies `part` of the contract names, and those they name."""
        seen: set[str] = set()
        todo = [part]
        while todo:
            for ref in re.findall(
                r'"#/components/schemas/([^"]+)"', json.dumps(todo.pop())
            ):
                if ref not in seen:
                    seen.add(ref)
                    todo.append(bodies[ref])
        return seen

    with_token = {
        name for name, body in bodies.items() if "token" in body.get("properties", {})
    }
    assert "SessionBody" in with_token
    return {
        (method.upper(), path)
        for path, operations in contract["paths"].items()
        for method, operation in operations.items()
        if named(operation.get("responses", {})) & with_token
    }


def test_the_answers_with_a_session_token_are_the_three_the_web_knows() -> None:
    # A page must never get a token in a body. POST /accounts and POST
    # /session answer the web with a cookie (session_answer); POST
    # /session/{provider} is refused to the web (PROVIDER_SIGN_IN). A new
    # endpoint whose answer has a `token` fails here until it does one of
    # the two, or is shown not to be a session's: then it joins
    # SESSION_ROUTES. What this cannot see: a token under another name
    # (`session_token`), and an answer the contract does not declare (a
    # bare JSONResponse or dict). The same on the app `main` builds, with
    # the endpoints it adds: test_start_says_when_the_web_app_is_on.
    assert token_answers(create_app(UNUSED)) == SESSION_ROUTES


@pytest.fixture
def whole(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """The whole API, with both keys, without a database."""
    monkeypatch.setenv(KEY_VARIABLE, KEY)
    monkeypatch.setenv(WEB_KEY_VARIABLE, WEB_KEY)
    return TestClient(create_app(UNUSED))


@pytest.mark.parametrize(
    "path", ["/session/apple", "/session/google", "/session/apple/", "/session/x/"]
)
def test_the_real_provider_endpoint_is_refused_to_the_web(
    whole: TestClient, path: str
) -> None:
    answer = whole.post(path, json={}, headers=WEB)
    assert (answer.status_code, code(answer)) == (503, "provider_unavailable")
    assert answer.json()["error"]["message"] == NO_PROVIDERS
    assert "token" not in answer.text
    # A phone still reaches the endpoint itself, which answers its own way.
    phone = whole.post(path.rstrip("/"), json={}, headers=PHONE)
    assert phone.status_code != 401
    assert NO_PROVIDERS not in phone.text


def test_the_whole_api_answers_the_web_as_the_small_one(whole: TestClient) -> None:
    asked = {"Origin": WEB_ORIGIN, "Access-Control-Request-Method": "GET"}
    assert whole.options("/me", headers=asked).status_code == 204
    me = whole.get("/me", headers=WEB)
    # No database here: what matters is that the key check let it in.
    assert (me.status_code, code(me)) == (503, "accounts_unavailable")
    assert me.headers["access-control-allow-origin"] == WEB_ORIGIN
    assert me.headers["cache-control"] == "no-store"
    refused = whole.get("/me", headers={KEY_HEADER: WEB_KEY})
    assert (refused.status_code, code(refused)) == (401, "unauthorized")


# --- At start ---


def test_start_refuses_a_web_key_that_cannot_be_used(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(entry.uvicorn, "run", lambda *a, **k: None)
    monkeypatch.setenv(KEY_VARIABLE, KEY)
    monkeypatch.setenv(WEB_KEY_VARIABLE, "short")
    with pytest.raises(SystemExit, match=f"{WEB_KEY_VARIABLE} is too short"):
        entry.main([])
    monkeypatch.setenv(WEB_KEY_VARIABLE, KEY)
    with pytest.raises(SystemExit, match="must not be"):
        entry.main([])


def test_start_says_when_the_web_app_is_on(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    started: list[FastAPI] = []
    monkeypatch.setattr(entry.uvicorn, "run", lambda app, **k: started.append(app))
    monkeypatch.setenv(KEY_VARIABLE, KEY)
    entry.main([])
    assert "Web app" not in capsys.readouterr().out
    monkeypatch.setenv(WEB_KEY_VARIABLE, WEB_KEY)
    entry.main([])
    out = capsys.readouterr().out
    assert f"Web app on: {WEB_ORIGIN}" in out
    assert WEB_KEY not in out and KEY not in out
    # The API as it really starts, with the endpoints `main` adds after
    # create_app: still no answer with a token but the three.
    off, on_ = started
    assert WebSession not in [m.cls for m in off.user_middleware]
    assert WebSession in [m.cls for m in on_.user_middleware]
    assert len(on_.openapi()["paths"]) > len(create_app(UNUSED).openapi()["paths"])
    assert token_answers(on_) == token_answers(off) == SESSION_ROUTES


# --- What the public key cannot do ---


def test_the_other_ways_in_give_the_web_no_token() -> None:
    # Apple and Google answer with a token in the body: not to a page.
    client = api(on())
    for provider in ("apple", "google"):
        answer = client.post(f"/session/{provider}", json={}, headers=WEB)
        assert (answer.status_code, code(answer)) == (503, "provider_unavailable")
        assert answer.headers["access-control-allow-origin"] == WEB_ORIGIN
    # A phone reaches the endpoint as before (here there is none: 404).
    assert client.post("/session/apple", json={}, headers=PHONE).status_code == 404


def test_the_limit_on_posts_counts_the_web_too() -> None:
    client = api(on(), access=Access(key=KEY, posts_per_minute=2))
    wrong = {**SIGN_IN, "password": "not the password"}
    for _ in range(2):
        assert client.post("/session", json=wrong, headers=WEB).status_code == 401
    third = client.post("/session", json=wrong, headers=WEB)
    assert (third.status_code, code(third)) == (429, "too_many_requests")
    assert third.headers["retry-after"]
    assert third.headers["access-control-allow-origin"] == WEB_ORIGIN
    assert "Retry-After" in third.headers["access-control-expose-headers"]


def test_only_the_middleware_can_mark_a_request_as_the_webs() -> None:
    assert from_web({"type": "http"}) is False
    assert from_web({"type": "http", WEB_MARK: "true"}) is False
    assert is_web({"type": "http", WEB_MARK: True}) is True
    # A header with the mark's name is a header, not the mark.
    client, _, token = signed_in_web()
    answer = client.get("/me", headers={WEB_MARK: "true", **cookie(token)})
    assert (answer.status_code, code(answer)) == (401, "unauthorized")


# --- Off without the variable ---


def test_without_the_web_key_nothing_is_added() -> None:
    app = FastAPI()
    install_web_session(app, WebAccess())
    assert app.user_middleware == []
    kinds = [m.cls for m in create_app(UNUSED).user_middleware]
    assert WebSession not in kinds


def test_with_the_web_key_the_api_has_the_web_around_the_key_check(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(KEY_VARIABLE, KEY)
    monkeypatch.setenv(WEB_KEY_VARIABLE, WEB_KEY)
    kinds = [m.cls for m in create_app(UNUSED).user_middleware]
    # The first is the outermost: the answers of CheckAccess pass by it.
    assert kinds.index(WebSession) < kinds.index(CheckAccess)
    assert BaseHTTPMiddleware not in kinds
    assert not issubclass(WebSession, BaseHTTPMiddleware)


def test_the_api_does_not_start_with_an_unusable_web_key(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(KEY_VARIABLE, KEY)
    monkeypatch.setenv(WEB_KEY_VARIABLE, KEY)
    with pytest.raises(WebSessionConfigError):
        create_app(UNUSED)


def test_without_the_web_key_the_web_apps_origin_is_any_other() -> None:
    fake = FakeAccounts()
    client = api(WebAccess(), fake)
    asked = {"Origin": WEB_ORIGIN, "Access-Control-Request-Method": "POST"}
    assert client.options("/session", headers=asked).status_code == 401
    refused = client.post("/session", json=SIGN_IN, headers=WEB)
    assert (refused.status_code, code(refused)) == (401, "unauthorized")
    assert "access-control-allow-origin" not in refused.headers
    # With the phones' key it is a phone: token in the body, no cookie.
    phone = client.post(
        "/session", json=SIGN_IN, headers={**PHONE, "Origin": WEB_ORIGIN}
    )
    assert phone.json()["token"] == fake.sessions[0]
    assert set_cookies(phone) == []
    assert "access-control-allow-origin" not in phone.headers
    me = client.get(
        "/me", headers={**PHONE, "Origin": WEB_ORIGIN, **cookie(fake.sessions[0])}
    )
    assert (me.status_code, code(me)) == (401, "not_signed_in")


# --- iOS and Android: the same answers as before ---

TOKEN_1 = f"tok{1:040d}"
BEARER_1 = {"Authorization": f"Bearer {TOKEN_1}"}
# What the apps send, and what they may get wrong: in this order, on an API
# with the web on and on the one of before. (method, path, headers, json)
ASKED: list[tuple[str, str, dict[str, str], Any]] = [
    ("GET", "/me", {}, None),
    ("GET", "/me", {KEY_HEADER: "wrong"}, None),
    ("GET", "/me", PHONE, None),
    ("POST", "/session", {}, SIGN_IN),
    ("POST", "/session", PHONE, BAD_SIGN_IN),
    ("POST", "/session", PHONE, {"email": "x"}),
    ("POST", "/session", PHONE, SIGN_IN),
    ("GET", "/me", {**PHONE, **BEARER_1}, None),
    ("GET", "/me", {**PHONE, "Authorization": "Bearer nobody"}, None),
    ("GET", "/me", {**PHONE, "Authorization": "Basic abc"}, None),
    # A cookie is nothing to a phone, with or without its token.
    ("GET", "/me", {**PHONE, **cookie(TOKEN_1)}, None),
    ("GET", "/me", {**PHONE, **BEARER_1, **cookie("x" * 43)}, None),
    ("POST", "/accounts", PHONE, SIGN_UP),
    ("POST", "/accounts", PHONE, {**SIGN_UP, "username": "!"}),
    ("POST", "/session/apple", PHONE, {}),
    ("OPTIONS", "/session", {}, None),
    ("OPTIONS", "/session", PHONE, None),
    ("GET", "/nowhere", PHONE, None),
    ("GET", "/me", {**PHONE, **BEARER_1, "Origin": SITE}, None),
    ("GET", "/me", {KEY_HEADER: WEB_KEY, **BEARER_1}, None),
    ("DELETE", "/session", PHONE, None),
    ("DELETE", "/session", {**PHONE, **BEARER_1}, None),
    ("DELETE", "/session", {**PHONE, **BEARER_1}, None),
    ("DELETE", "/me", {**PHONE, "Authorization": f"Bearer tok{2:040d}"}, None),
]


@pytest.mark.parametrize("limit", [0, 3], ids=["no limit", "3 posts a minute"])
def test_the_phones_get_the_answers_and_headers_of_before(limit: int) -> None:
    access = Access(key=KEY, posts_per_minute=limit)
    before, now = api(None, access=access), api(on(), access=access)
    for method, path, headers, body in ASKED:
        old = before.request(method, path, headers=headers, json=body)
        new = now.request(method, path, headers=headers, json=body)
        asked = f"{method} {path} {sorted(headers)}"
        assert (new.status_code, new.content) == (old.status_code, old.content), asked
        assert dict(new.headers) == dict(old.headers), asked
        assert set_cookies(new) == [], asked


def test_the_phones_list_meets_every_kind_of_answer() -> None:
    # So that the comparison above is not one of refusals alone.
    client = api(on())
    seen = {
        client.request(method, path, headers=headers, json=body).status_code
        for method, path, headers, body in ASKED
    }
    assert {200, 201, 204, 401, 404, 422} <= seen


# --- In PostgreSQL, through create_app ---


@pytest.fixture
def real(migrated_database_url: str, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv(KEY_VARIABLE, KEY)
    monkeypatch.setenv(WEB_KEY_VARIABLE, WEB_KEY)
    database = Database(migrated_database_url)
    database.migrate()
    return TestClient(create_app(UNUSED, accounts=Accounts(database)))


def test_a_browser_session_is_a_session_of_accounts(real: TestClient) -> None:
    made = real.post("/accounts", json=SIGN_UP, headers=WEB)
    assert made.status_code == 201
    assert set(made.json()) == {"user"}
    (line,) = set_cookies(made)
    token = line.split(";")[0].removeprefix(f"{COOKIE}=")
    assert TOKEN.fullmatch(token) and token not in made.text
    web = {**WEB, **cookie(token)}
    assert real.get("/me", headers=web).json()["email"] == SIGN_UP["email"]
    # The same row a phone's session is: the token opens it there as a
    # Bearer token, which only the test knows.
    as_phone = {**PHONE, "Authorization": f"Bearer {token}"}
    assert real.get("/me", headers=as_phone).status_code == 200
    out = real.delete("/session", headers=web)
    assert out.status_code == 204 and set_cookies(out) == [no_cookie()]
    # Revoked on the server: the cookie, kept by hand, opens nothing.
    assert real.get("/me", headers=web).status_code == 401
    assert real.get("/me", headers=as_phone).status_code == 401
