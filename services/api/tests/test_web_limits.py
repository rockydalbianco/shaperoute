"""What the web app's public key opens, and how often (TASK-594 part S2):
less to reach and a limit on everything, for the web's requests alone; the
phones as before."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from route_engine.network import FileSource

from shaperoute_api import __main__ as entry
from shaperoute_api.access import KEY_HEADER, KEY_VARIABLE, TOO_MANY, Access, protect
from shaperoute_api.app import create_app
from shaperoute_api.web_limits import (
    API_PAGES,
    CITY_SEARCH_OFF,
    DAY_S,
    NOT_FOR_WEB,
    PREFLIGHTS_PER_MINUTE,
    SEARCH_OFF,
    SEARCHES,
    SEARCHES_PER_CLIENT_PER_DAY,
    SEARCHES_PER_MINUTE,
    WEB_REQUESTS_PER_MINUTE,
    WEB_SEARCHES_PER_DAY,
    WORK,
    WORK_PER_MINUTE,
    WebLimits,
    not_for_web,
    plain,
)
from shaperoute_api.web_session import (
    COOKIE,
    WEB_KEY_VARIABLE,
    WEB_ORIGIN,
    WebAccess,
    install_web_session,
    no_cookie,
)

REPO = Path(__file__).resolve().parents[3]
UNUSED = FileSource(REPO / "unused.graphml")
HIDDEN_ON_WEB = REPO / "apps" / "mobile" / "src" / "web" / "hiddenOnWeb.ts"
KEY = "the-phones-own-test-key"
WEB_KEY = "the-web-apps-test-key"
WEB = {KEY_HEADER: WEB_KEY, "Origin": WEB_ORIGIN}
PHONE = {KEY_HEADER: KEY}


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def api(limits: WebLimits | None, web: bool = True) -> TestClient:
    """Something of each kind behind the two keys; `web` False: the API of
    before this task."""
    app = FastAPI()

    @app.get("/places")
    def places() -> dict[str, str]:
        return {"places": "found"}

    @app.get("/cities")
    def cities() -> dict[str, str]:
        return {"places": "found"}

    @app.post("/route-jobs")
    def route_jobs() -> dict[str, str]:
        return {"job": "made"}

    @app.get("/route-jobs/{job_id}")
    def route_job(job_id: str) -> dict[str, str]:
        return {"job": job_id}

    @app.get("/thing")
    def thing() -> dict[str, str]:
        return {"thing": "read"}

    @app.put("/me/push-token")
    def push_token() -> dict[str, str]:
        return {"push": "kept"}

    @app.get("/phone-zones/{network}/places")
    def zone_places(network: str) -> dict[str, str]:
        return {"zone": network}

    @app.delete("/session")
    def sign_out() -> dict[str, str]:
        return {"session": "ended"}

    protect(app, Access(key=KEY, posts_per_minute=0))
    if web:
        install_web_session(app, WebAccess(key=WEB_KEY), limits)
    return TestClient(app)


def code(answer: Any) -> str:
    return str(answer.json()["error"]["code"])


@pytest.fixture(autouse=True)
def no_keys_in_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in (KEY_VARIABLE, WEB_KEY_VARIABLE, "SHAPEROUTE_RATE_LIMIT"):
        monkeypatch.delenv(name, raising=False)


# --- The lists ---


def test_every_phone_only_part_has_its_line() -> None:
    # hiddenOnWeb.ts is where the user's list is kept: a part added there
    # must say here which paths of the API it has, or that it has none.
    source = HIDDEN_ON_WEB.read_text(encoding="utf-8")
    listed = re.search(r"PHONE_ONLY = \[(.*?)\] as const", source, re.DOTALL)
    assert listed is not None
    parts = re.findall(r'^\s*"(\w+)",\s*$', listed.group(1), re.MULTILINE)
    assert len(parts) == len(set(parts)) >= 8
    assert set(NOT_FOR_WEB) == set(parts)


def all_paths(monkeypatch: pytest.MonkeyPatch) -> dict[str, set[str]]:
    """The paths of the API as `main` starts it, each with its methods."""
    started: list[FastAPI] = []
    monkeypatch.setattr(entry.uvicorn, "run", lambda app, **k: started.append(app))
    entry.main([])
    return {
        path: {method.upper() for method in operations}
        for path, operations in started[0].openapi()["paths"].items()
    }


def test_the_lists_name_paths_the_api_has(monkeypatch: pytest.MonkeyPatch) -> None:
    # A path renamed in the API must be renamed here, or it loses its limit.
    paths = all_paths(monkeypatch)
    for roots in NOT_FOR_WEB.values():
        for root in roots:
            assert any(p == root or p.startswith(root + "/") for p in paths), root
    assert SEARCHES <= {p for p, methods in paths.items() if "GET" in methods}
    assert WORK <= {p for p, methods in paths.items() if "POST" in methods}
    app = create_app(UNUSED)
    assert {app.docs_url, app.redoc_url, app.openapi_url} == set(API_PAGES)


def test_the_searches_with_a_limit_are_those_that_say_they_can_be_off(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # The day's limit answers as an API without the search's key does.
    assert SEARCH_OFF["/places"] == "Place search is off on this API."
    assert CITY_SEARCH_OFF == "City search is off on this API."
    assert set(SEARCH_OFF) <= SEARCHES


def test_the_starting_numbers() -> None:
    # Agreed with the Coordinatore (2026-12-09), to set against the real
    # use before the web key is on the server.
    assert (
        WEB_REQUESTS_PER_MINUTE,
        SEARCHES_PER_MINUTE,
        WORK_PER_MINUTE,
        SEARCHES_PER_CLIENT_PER_DAY,
        WEB_SEARCHES_PER_DAY,
        PREFLIGHTS_PER_MINUTE,
    ) == (300, 40, 10, 200, 1500, 600)


@pytest.mark.parametrize(
    ("path", "same"),
    [
        ("/places", "/places"),
        ("/places/", "/places"),
        ("/places//", "/places"),
        ("/PLACES", "/places"),
        ("/Places/", "/places"),
        ("/", "/"),
        ("", "/"),
        ("/me/Push-Token/abc/", "/me/push-token/abc"),
    ],
)
def test_a_path_is_read_without_its_final_slash_and_capitals(
    path: str, same: str
) -> None:
    assert plain(path) == same


@pytest.mark.parametrize(
    "path",
    [
        "/docs",
        "/docs/oauth2-redirect",
        "/redoc",
        "/openapi.json",
        "/me/push-token",
        "/me/push-token/forget",
        "/me/push-token/abc",
        "/people/from-contacts",
        "/phone-zones/foot",
        "/phone-zones/foot/places",
        "/me/live-shares",
        "/me/live-shares/7/updates",
    ],
)
def test_what_a_page_has_no_use_for(path: str) -> None:
    assert not_for_web(path)
    assert not_for_web(plain(path.upper() + "/"))


@pytest.mark.parametrize(
    "path",
    [
        "/",
        "/me",
        "/session",
        "/places",
        "/docsx",
        "/documents",
        "/me/push-tokens",
        "/people",
        "/phone-zonesx",
        # The page of a live link is the site's; the feed's live map is not
        # a recording.
        "/live",
        "/live-shares/abc",
        "/me/live",
    ],
)
def test_what_a_page_may_ask(path: str) -> None:
    assert not not_for_web(path)


# --- The limits, one at a time ---


def test_each_client_has_its_requests_a_minute() -> None:
    clock = Clock()
    limits = WebLimits(clock, requests=3)
    for _ in range(3):
        assert limits.refused("GET", "/thing", "a") is None
    stopped = limits.refused("GET", "/thing", "a")
    assert stopped is not None and stopped.status_code == 429
    assert stopped.headers["retry-after"] == "60"
    # GETs and the rest alike, and each client its own.
    assert limits.refused("DELETE", "/session", "a") is not None
    assert limits.refused("GET", "/thing", "b") is None
    clock.now += 60
    assert limits.refused("GET", "/thing", "a") is None


def test_searches_have_a_smaller_budget() -> None:
    clock = Clock()
    limits = WebLimits(clock, searches=2)
    assert limits.refused("GET", "/places", "a") is None
    assert limits.refused("GET", "/cities", "a") is None
    for path in sorted(SEARCHES):
        stopped = limits.refused("GET", path, "a")
        assert stopped is not None and stopped.status_code == 429, path
    # The rest goes on, and so does another client.
    assert limits.refused("GET", "/thing", "a") is None
    assert limits.refused("GET", "/places", "b") is None
    clock.now += 30
    assert limits.refused("GET", "/places", "a") is not None
    clock.now += 30
    assert limits.refused("GET", "/places", "a") is None


def test_work_has_a_smaller_budget() -> None:
    limits = WebLimits(Clock(), work=2)
    assert limits.refused("POST", "/route-jobs", "a") is None
    assert limits.refused("POST", "/shape-readings", "a") is None
    for path in sorted(WORK):
        stopped = limits.refused("POST", path, "a")
        assert stopped is not None and stopped.status_code == 429, path
    # Waiting for a route is not asking for one.
    assert limits.refused("GET", "/route-jobs/abc", "a") is None
    assert limits.refused("DELETE", "/route-jobs/abc", "a") is None
    assert limits.refused("POST", "/route-jobs", "b") is None


def test_the_web_together_has_its_searches_a_day() -> None:
    clock = Clock()
    limits = WebLimits(clock, searches_a_day=5)
    # Five clients, one search each: nobody near a limit of its own.
    for n in range(5):
        assert limits.refused("GET", "/places", f"client {n}") is None
    off = limits.refused("GET", "/places", "one more")
    assert off is not None and off.status_code == 503
    assert b"Place search is off on this API." in off.body
    assert "retry-after" not in off.headers
    for path in ("/cities", "/city-suggestions", "/nearby-cities"):
        off = limits.refused("GET", path, "one more")
        assert off is not None and off.status_code == 503
        assert CITY_SEARCH_OFF.encode() in off.body
    # Only the searches: the rest of the web goes on.
    assert limits.refused("GET", "/thing", "one more") is None
    assert limits.refused("POST", "/route-jobs", "one more") is None
    clock.now += DAY_S - 1
    assert limits.refused("GET", "/places", "late") is not None
    clock.now += 1
    assert limits.refused("GET", "/places", "late") is None


def test_one_client_spends_the_day_no_faster_than_its_minute() -> None:
    limits = WebLimits(Clock(), searches=2, searches_a_day=4)
    for _ in range(50):
        limits.refused("GET", "/places", "greedy")
    # Two counted, forty-eight stopped before the day's count.
    assert limits.refused("GET", "/places", "b") is None
    assert limits.refused("GET", "/places", "c") is None
    assert limits.refused("GET", "/places", "d") is not None


def test_each_client_has_its_searches_a_day() -> None:
    # One address alone must not spend the web's day for everybody else.
    clock = Clock()
    limits = WebLimits(clock, searches_a_client_a_day=3, searches_a_day=5)
    for path in ("/places", "/cities", "/nearby-cities"):
        assert limits.refused("GET", path, "greedy") is None
        clock.now += 61
    # Its minute is free again, its day is not: a search that is off, so
    # the app asks Photon itself and the person searches on.
    for _ in range(40):
        off = limits.refused("GET", "/places", "greedy")
        assert off is not None and off.status_code == 503
        assert b"Place search is off on this API." in off.body
        assert "retry-after" not in off.headers
        clock.now += 61
    cities = limits.refused("GET", "/city-suggestions", "greedy")
    assert cities is not None and CITY_SEARCH_OFF.encode() in cities.body
    # The forty-one refused were not counted against the web: two are left.
    assert limits.refused("GET", "/places", "b") is None
    assert limits.refused("GET", "/places", "c") is None
    assert limits.refused("GET", "/places", "d") is not None
    # The rest of what the greedy client asks goes on.
    assert limits.refused("GET", "/thing", "greedy") is None
    assert limits.refused("POST", "/route-jobs", "greedy") is None


def test_a_clients_day_is_any_24_hours() -> None:
    clock = Clock()
    limits = WebLimits(clock, searches_a_client_a_day=1)
    assert limits.refused("GET", "/places", "a") is None
    clock.now += DAY_S - 1
    assert limits.refused("GET", "/places", "a") is not None
    clock.now += 1
    assert limits.refused("GET", "/places", "a") is None


def test_a_refused_path_spends_nothing() -> None:
    limits = WebLimits(Clock(), requests=1)
    for _ in range(5):
        stopped = limits.refused("GET", "/docs", "a")
        assert stopped is not None and stopped.status_code == 404
    assert limits.refused("GET", "/thing", "a") is None


# --- Through the API ---


def test_the_web_does_not_get_what_only_a_phone_does() -> None:
    client = api(WebLimits(Clock()))
    for method, path in (
        ("PUT", "/me/push-token"),
        ("GET", "/phone-zones/foot/places"),
        ("GET", "/docs"),
        ("GET", "/openapi.json"),
    ):
        answer = client.request(method, path, headers=WEB)
        assert (answer.status_code, code(answer)) == (404, "http_error"), path
        # Readable by the page, as any answer to it.
        assert answer.headers["access-control-allow-origin"] == WEB_ORIGIN
    # A phone gets them as before.
    assert client.put("/me/push-token", headers=PHONE).json() == {"push": "kept"}
    assert client.get("/phone-zones/foot/places", headers=PHONE).status_code == 200
    assert client.get("/openapi.json", headers=PHONE).status_code == 200


def test_too_many_requests_is_an_answer_the_page_can_read() -> None:
    client = api(WebLimits(Clock(), requests=2))
    assert client.get("/thing", headers=WEB).status_code == 200
    assert client.get("/thing", headers=WEB).status_code == 200
    answer = client.get("/thing", headers=WEB)
    assert (answer.status_code, code(answer)) == (429, "too_many_requests")
    assert answer.json()["error"]["message"] == TOO_MANY
    assert answer.headers["retry-after"] == "60"
    assert answer.headers["access-control-allow-origin"] == WEB_ORIGIN
    assert answer.headers["access-control-allow-credentials"] == "true"
    assert "Retry-After" in answer.headers["access-control-expose-headers"]
    assert answer.headers["cache-control"] == "no-store"


@pytest.mark.parametrize(
    "spelled",
    [
        "/places",
        "/places/",
        "/PLACES",
        "/Places/",
        "/%70laces",
        "/places?q=x",
        "/pl%61ces/",
    ],
)
def test_no_spelling_of_a_path_gets_around_its_limit(spelled: str) -> None:
    client = api(WebLimits(Clock(), searches=3))
    for _ in range(3):
        assert client.get("/places", headers=WEB).status_code == 200
    answer = client.get(spelled, headers=WEB, follow_redirects=False)
    assert (answer.status_code, code(answer)) == (429, "too_many_requests")
    # And each spelling counts: none is a second budget.
    fresh = api(WebLimits(Clock(), searches=3))
    for _ in range(3):
        fresh.get(spelled, headers=WEB, follow_redirects=False)
    assert fresh.get("/places", headers=WEB).status_code == 429


@pytest.mark.parametrize(
    "spelled",
    [
        "/DOCS",
        "/docs/",
        "/%64ocs",
        "/OpenAPI.json",
        "/me/PUSH-token/",
        "/me/push%2Dtoken",
    ],
)
def test_no_spelling_of_a_path_reaches_what_is_not_for_the_web(spelled: str) -> None:
    client = api(WebLimits(Clock()))
    for method in ("GET", "PUT"):
        answer = client.request(method, spelled, headers=WEB, follow_redirects=False)
        assert (answer.status_code, code(answer)) == (404, "http_error")


def test_the_day_of_the_web_is_over_and_the_phones_search_on() -> None:
    client = api(WebLimits(Clock(), searches_a_day=2))
    assert client.get("/places", headers=WEB).status_code == 200
    assert client.get("/cities", headers=WEB).status_code == 200
    off = client.get("/places", headers=WEB)
    assert (off.status_code, code(off)) == (503, "http_error")
    assert off.json()["error"]["message"] == "Place search is off on this API."
    assert off.headers["access-control-allow-origin"] == WEB_ORIGIN
    cities = client.get("/cities", headers=WEB)
    assert cities.json()["error"]["message"] == CITY_SEARCH_OFF
    for _ in range(10):
        assert client.get("/places", headers=PHONE).json() == {"places": "found"}


def test_a_clients_day_of_searches_is_over_through_the_api() -> None:
    client = api(WebLimits(Clock(), searches_a_client_a_day=2))
    assert client.get("/places", headers=WEB).status_code == 200
    assert client.get("/cities", headers=WEB).status_code == 200
    off = client.get("/places", headers=WEB)
    assert (off.status_code, code(off)) == (503, "http_error")
    assert off.json()["error"]["message"] == "Place search is off on this API."
    assert off.headers["access-control-allow-origin"] == WEB_ORIGIN
    # A phone at the same address searches on.
    assert client.get("/places", headers=PHONE).json() == {"places": "found"}


def test_asking_first_is_not_counted_with_the_requests() -> None:
    clock = Clock()
    client = api(WebLimits(clock, requests=2, preflights=3))
    asked = {"Origin": WEB_ORIGIN, "Access-Control-Request-Method": "GET"}
    for _ in range(3):
        assert client.options("/thing", headers=asked).status_code == 204
    # The requests still have their two.
    assert client.get("/thing", headers=WEB).status_code == 200
    assert client.get("/thing", headers=WEB).status_code == 200
    # Asking has a limit of its own, wide in the real numbers.
    assert client.options("/thing", headers=asked).status_code == 429
    clock.now += 60
    assert client.options("/thing", headers=asked).status_code == 204


def test_a_sign_out_stopped_by_a_limit_forgets_the_cookie_all_the_same() -> None:
    client = api(WebLimits(Clock(), requests=1))
    sent = {**WEB, "Cookie": f"{COOKIE}={'t' * 43}"}
    assert client.get("/thing", headers=sent).status_code == 200
    out = client.delete("/session", headers=sent)
    assert out.status_code == 429
    assert out.headers.get_list("set-cookie") == [no_cookie()]
    # Nothing else stopped by a limit touches the cookie.
    assert client.get("/thing", headers=sent).headers.get_list("set-cookie") == []


def test_a_wrong_key_from_the_web_origin_spends_nobodys_budget() -> None:
    client = api(WebLimits(Clock(), requests=1))
    for _ in range(5):
        refused = client.get(
            "/thing", headers={KEY_HEADER: "wrong", "Origin": WEB_ORIGIN}
        )
        assert refused.status_code == 401
    assert client.get("/thing", headers=WEB).status_code == 200


# --- iOS and Android: the same answers as before ---

ASKED: list[tuple[str, str]] = [
    *[("GET", "/thing")] * 6,
    *[("GET", "/places")] * 6,
    *[("GET", "/cities")] * 3,
    *[("POST", "/route-jobs")] * 6,
    ("GET", "/route-jobs/abc"),
    ("PUT", "/me/push-token"),
    ("GET", "/phone-zones/foot/places"),
    ("GET", "/docs"),
    ("GET", "/openapi.json"),
    ("GET", "/places/"),
    ("GET", "/PLACES"),
    ("DELETE", "/session"),
    ("OPTIONS", "/thing"),
    ("GET", "/nowhere"),
]


@pytest.mark.parametrize(
    "headers",
    [
        PHONE,
        {},
        {KEY_HEADER: "wrong"},
        {**PHONE, "Origin": "https://getmuw.app"},
        {KEY_HEADER: WEB_KEY},
    ],
)
def test_the_phones_get_the_answers_and_headers_of_before(
    headers: dict[str, str],
) -> None:
    # Every limit at one: a phone would meet it at once if it were asked.
    tight = WebLimits(
        Clock(),
        requests=1,
        searches=1,
        work=1,
        searches_a_client_a_day=1,
        searches_a_day=1,
        preflights=1,
    )
    before, now = api(None, web=False), api(tight)
    # The web has spent all it has.
    for method, path in (
        ("GET", "/places"),
        ("POST", "/route-jobs"),
        ("GET", "/thing"),
    ):
        now.request(method, path, headers=WEB)
    assert now.get("/thing", headers=WEB).status_code == 429
    for method, path in ASKED:
        old = before.request(method, path, headers=headers, follow_redirects=False)
        new = now.request(method, path, headers=headers, follow_redirects=False)
        assert (new.status_code, new.content) == (old.status_code, old.content), path
        assert dict(new.headers) == dict(old.headers), path


def test_the_phones_list_meets_what_the_web_is_refused() -> None:
    client = api(None, web=False)
    seen = {
        (
            path,
            client.request(
                method, path, headers=PHONE, follow_redirects=False
            ).status_code,
        )
        for method, path in ASKED
    }
    assert {("/me/push-token", 200), ("/openapi.json", 200), ("/places", 200)} <= seen


# --- The whole API ---


def test_the_whole_api_limits_the_web_and_not_the_phones(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(KEY_VARIABLE, KEY)
    monkeypatch.setenv(WEB_KEY_VARIABLE, WEB_KEY)
    client = TestClient(create_app(UNUSED))
    for path in ("/docs", "/openapi.json", "/redoc"):
        assert client.get(path, headers=WEB).status_code == 404, path
        assert client.get(path, headers=PHONE).status_code == 200, path
    # A search goes on to the API, which has no key here: its own 503.
    for _ in range(SEARCHES_PER_MINUTE):
        assert client.get("/places?q=levico", headers=WEB).status_code == 503
    stopped = client.get("/places?q=levico", headers=WEB)
    assert (stopped.status_code, code(stopped)) == (429, "too_many_requests")
    assert client.get("/places?q=levico", headers=PHONE).status_code == 503
