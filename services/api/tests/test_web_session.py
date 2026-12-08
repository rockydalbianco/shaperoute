"""MuW in a browser (TASK-594 part S, ADR-0460): the session in a cookie no
script reads, for the web app's origin alone; the phones exactly as before;
nothing at all without SHAPEROUTE_WEB_API_KEY."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, cast

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from starlette.middleware.base import BaseHTTPMiddleware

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
    TOKEN,
    WEB_KEY_VARIABLE,
    WEB_ORIGIN,
    WebAccess,
    WebSession,
    WebSessionConfigError,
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
        self.sessions.remove(token)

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
    app = FastAPI()
    protect(app, access or Access(key=KEY, posts_per_minute=0))
    if web is not None:
        install_web_session(app, web)
    install_accounts(app, cast(Accounts, fake or FakeAccounts()))
    return TestClient(app)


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


@pytest.mark.parametrize(
    "origin",
    [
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
    ],
)
def test_only_the_exact_origin_is_the_web_apps(origin: str | None) -> None:
    assert on().ours(origin) is False
    assert on().ours(WEB_ORIGIN) is True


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

BAD_SIGN_IN = {**SIGN_IN, "password": "not the password"}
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
