"""What the web app's public key opens, and how often (TASK-594 part S2):
less to reach and a limit on everything, for the web's requests alone; the
phones as before."""

from __future__ import annotations

import asyncio
import inspect
import logging
import re
from pathlib import Path
from typing import Any
from unittest.mock import MagicMock

import pytest
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from route_engine.network import FileSource

from shaperoute_api import __main__ as entry
from shaperoute_api import app as app_module
from shaperoute_api import nearby_cities, schemas
from shaperoute_api.access import (
    KEY_HEADER,
    KEY_VARIABLE,
    LIMIT_VARIABLE,
    TOO_MANY,
    Access,
    protect,
)
from shaperoute_api.accounts import accounts_of
from shaperoute_api.app import create_app
from shaperoute_api.web_limits import (
    API_PAGES,
    BODIES_AT_ONCE,
    BODIES_AT_ONCE_A_CLIENT,
    BODY_BYTES,
    BODY_SLOWEST_BYTES_S,
    BODY_WAIT_MOST_S,
    BODY_WAIT_S,
    DAY_S,
    LARGE_BODIES_AT_ONCE,
    LARGE_BODIES_AT_ONCE_A_CLIENT,
    LARGE_BODY_BYTES,
    MAX_BODY_BYTES,
    MAX_CLIENTS,
    NOT_FOR_WEB,
    PREFLIGHTS_PER_MINUTE,
    SEARCH_OFF,
    SEARCHES,
    SEARCHES_PER_CLIENT_PER_DAY,
    SEARCHES_PER_MINUTE,
    SEARCHING_WORK,
    SPENDS_THE_SEARCH,
    STROKES,
    STROKES_PER_MINUTE,
    WEB_REQUESTS_PER_MINUTE,
    WEB_SEARCHES_PER_DAY,
    WEB_STROKES_PER_MINUTE,
    WEB_WORK_PER_MINUTE,
    WORK,
    WORK_PER_MINUTE,
    Budget,
    WebLimits,
    body_wait_s,
    client_key,
    is_large,
    most_bytes,
    not_for_web,
    path_bytes,
    plain,
)
from shaperoute_api.web_session import (
    COOKIE,
    WEB_KEY_VARIABLE,
    WEB_ORIGIN,
    WebAccess,
    WebSession,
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

    @app.post("/shape-readings")
    def shape_readings(body: dict[str, str]) -> dict[str, str]:
        return {"shape": "read"}

    @app.get("/route-jobs/{job_id}")
    def route_job(job_id: str) -> dict[str, str]:
        return {"job": job_id}

    @app.post("/stroke-matches")
    def stroke(body: dict[str, str]) -> dict[str, str]:
        return {"stroke": "matched"}

    @app.get("/stroke-matches", status_code=204)
    def strokes_matched() -> None:
        return None

    @app.post("/way-back")
    def way_back(request: Request) -> dict[str, str | None]:
        # As way_back_api.py: the phone says which it is.
        return {"way": "back", "phone": request.headers.get("x-phone-id")}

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
    assert set(SEARCH_OFF) == SEARCHES | SEARCHING_WORK
    assert SEARCHING_WORK <= WORK
    assert SPENDS_THE_SEARCH == {("GET", p) for p in SEARCHES} | {
        ("POST", "/themed-route-jobs")
    }
    # The words are the API's own, where it has no key of the place search.
    said = inspect.getsource(app_module) + inspect.getsource(nearby_cities)
    for words in SEARCH_OFF.values():
        assert f'"{words}"' in said, words


def test_the_starting_numbers() -> None:
    # Agreed with the Coordinatore (2026-12-09), to set against the real
    # use before the web key is on the server.
    assert (
        WEB_REQUESTS_PER_MINUTE,
        SEARCHES_PER_MINUTE,
        WORK_PER_MINUTE,
        WEB_WORK_PER_MINUTE,
        SEARCHES_PER_CLIENT_PER_DAY,
        WEB_SEARCHES_PER_DAY,
        PREFLIGHTS_PER_MINUTE,
        MAX_CLIENTS,
    ) == (300, 40, 10, 30, 200, 750, 600, 20_000)
    # Agreed with the Coordinatore on 2026-12-10, with the strokes.
    assert (STROKES_PER_MINUTE, WEB_STROKES_PER_MINUTE) == (40, 300)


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
        assert SEARCH_OFF[path].encode() in off.body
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
    assert cities is not None and b"City search is off" in cities.body
    # The forty-one refused were not counted against the web: two are left.
    assert limits.refused("GET", "/places", "b") is None
    assert limits.refused("GET", "/places", "c") is None
    assert limits.refused("GET", "/places", "d") is not None
    # The rest of what the greedy client asks goes on.
    assert limits.refused("GET", "/thing", "greedy") is None
    assert limits.refused("POST", "/route-jobs", "greedy") is None


def test_a_clients_day_starts_with_its_first_search() -> None:
    clock = Clock()
    limits = WebLimits(clock, searches_a_client_a_day=1)
    assert limits.refused("GET", "/places", "a") is None
    clock.now += DAY_S - 1
    assert limits.refused("GET", "/places", "a") is not None
    clock.now += 1
    assert limits.refused("GET", "/places", "a") is None


# --- What the review of #2246 asked for ---


def test_a_table_keeps_a_number_and_a_time_for_each_client() -> None:
    clock = Clock()
    budget = Budget(2, 60.0, clock)
    assert budget.wait_s("a") == 0 and budget.wait_s("a") == 0
    assert budget.wait_s("a") == 60
    clock.now += 45
    assert budget.wait_s("a") == 15
    assert budget.full("a") and not budget.full("b")
    # Asking whether it is full keeps nothing of who asked.
    assert len(budget) == 1
    clock.now += 15
    assert not budget.full("a")
    assert budget.wait_s("a") == 0


def test_a_table_never_grows_past_its_size() -> None:
    clock = Clock()
    budget = Budget(5, 60.0, clock, max_clients=3)
    for client in ("a", "b", "c"):
        assert budget.wait_s(client) == 0
    # Full of clients still counted: a new one waits, those there go on.
    for n in range(1000):
        assert budget.wait_s(f"new {n}") == 60
    assert len(budget) == 3
    assert budget.wait_s("a") == 0
    # Once their minute is over there is room again.
    clock.now += 60
    assert budget.wait_s("d") == 0
    assert len(budget) == 1


def test_a_table_is_cleared_every_so_many_calls_not_at_each() -> None:
    clock = Clock()
    budget = Budget(5, 60.0, clock, max_clients=1000, prune_every=100)
    for n in range(50):
        budget.wait_s(f"client {n}")
    clock.now += 61
    # What ended is still there: a call does not walk the table.
    for _ in range(40):
        budget.wait_s("z")
    assert len(budget) == 51
    for _ in range(10):
        budget.wait_s("z")
    assert len(budget) == 1


def test_a_full_table_is_cleared_at_most_once_a_second() -> None:
    clock = Clock()
    budget = Budget(5, 60.0, clock, max_clients=2, prune_every=10**9)
    budget.wait_s("a")
    clock.now += 30
    budget.wait_s("b")
    clock.now += 30.5
    # "a" has ended: the clearing makes room for "c".
    assert budget.wait_s("c") == 0
    assert len(budget) == 2
    # Full again of clients still counted, cleared half a second ago: no
    # second walk, no room.
    clock.now += 0.5
    assert budget.wait_s("d") == 60


def test_once_the_webs_day_is_over_a_new_address_leaves_no_line() -> None:
    # W1: a script with many addresses must not grow a table kept a day.
    limits = WebLimits(Clock(), searches_a_day=2)
    assert limits.refused("GET", "/places", "a") is None
    assert limits.refused("GET", "/places", "b") is None
    assert len(limits.client_searches_a_day) == 2
    for n in range(500):
        off = limits.refused("GET", "/places", f"10.0.{n // 250}.{n % 250}")
        assert off is not None and off.status_code == 503
    assert len(limits.client_searches_a_day) == 2


def test_the_clients_tables_have_a_size() -> None:
    limits = WebLimits(Clock(), max_clients=3)
    for n in range(3):
        assert limits.refused("GET", "/places", f"10.0.0.{n}") is None
    # A fourth address finds every table full: refused, and no line kept.
    stopped = limits.refused("GET", "/places", "10.0.0.9")
    assert stopped is not None and stopped.status_code == 429
    assert len(limits.client_searches_a_day) == len(limits.all) == 3
    # Those there go on.
    assert limits.refused("GET", "/places", "10.0.0.1") is None


def test_a_themed_route_is_work_and_a_search_of_the_day() -> None:
    # W2: it asks the place search for its places, so it spends the quota.
    limits = WebLimits(Clock(), searches_a_client_a_day=3, searches_a_day=50)
    assert limits.refused("POST", "/themed-route-jobs", "a") is None
    assert limits.refused("GET", "/places", "a") is None
    assert limits.refused("POST", "/themed-route-jobs", "a") is None
    off = limits.refused("POST", "/themed-route-jobs", "a")
    assert off is not None and off.status_code == 503
    assert b"Themed routes are off on this API." in off.body
    # The same day as the searches', and only what searches: a route goes on.
    assert limits.refused("GET", "/places", "a") is not None
    assert limits.refused("POST", "/route-jobs", "a") is None
    # And the web's day counts it too.
    few = WebLimits(Clock(), searches_a_day=1)
    assert few.refused("POST", "/themed-route-jobs", "a") is None
    assert few.refused("GET", "/places", "b") is not None
    assert few.refused("POST", "/themed-route-jobs", "c") is not None
    # Polling the job is neither.
    assert few.refused("GET", "/themed-route-jobs/abc", "c") is None


@pytest.mark.parametrize(
    ("address", "counted_as"),
    [
        ("203.0.113.7", "203.0.113.7"),
        ("2001:db8:1:2:aaaa:bbbb:cccc:dddd", "2001:db8:1:2::/64"),
        ("2001:db8:1:2::1", "2001:db8:1:2::/64"),
        ("2001:DB8:1:2:0:0:0:9", "2001:db8:1:2::/64"),
        ("2001:db8:1:3::1", "2001:db8:1:3::/64"),
        ("::ffff:203.0.113.7", "203.0.113.7"),
        ("fe80::1%eth0", "fe80::/64"),
        ("::1", "::/64"),
        ("unknown", "unknown"),
        ("", ""),
    ],
)
def test_an_ipv6_client_is_its_64(address: str, counted_as: str) -> None:
    assert client_key(address) == counted_as


def test_one_machine_with_a_whole_ipv6_net_is_one_client() -> None:
    # W3: every address of a /64 shares each budget for a client.
    limits = WebLimits(Clock(), requests=3, searches=2, work=2, preflights=2)
    assert limits.refused("GET", "/places", "2001:db8::1") is None
    assert limits.refused("GET", "/places", "2001:db8::2") is None
    assert limits.refused("GET", "/places", "2001:db8:0:0:ffff::3") is not None
    assert limits.refused("GET", "/thing", "2001:db8::4") is not None
    # Another /64 is another client; an IPv4 address another still.
    assert limits.refused("GET", "/places", "2001:db8:0:1::1") is None
    assert limits.refused("GET", "/places", "203.0.113.7") is None
    assert limits.preflight_refused("2001:db8:9::1") is None
    assert limits.preflight_refused("2001:db8:9::2") is None
    assert limits.preflight_refused("2001:db8:9::3") is not None


def took(limits: WebLimits, path: str, client: str, status: int = 202) -> bool:
    """One POST of work as web_session.py passes it: let in, then answered."""
    if limits.refused("POST", path, client) is not None:
        return False
    limits.answered("POST", path, status, limits.mark())
    return True


def test_all_the_web_together_has_its_work_a_minute() -> None:
    # W3: the route workers are the phones' too.
    clock = Clock()
    limits = WebLimits(clock, work=2, web_work=3)
    for client in ("a", "b", "c"):
        assert took(limits, "/route-jobs", client)
    clock.now += 20
    stopped = limits.refused("POST", "/shape-readings", "d")
    assert stopped is not None and stopped.status_code == 429
    assert stopped.headers["retry-after"] == "40"
    # The rest of the web goes on: reading, searching, waiting for a route.
    assert limits.refused("GET", "/route-jobs/abc", "d") is None
    assert limits.refused("GET", "/places", "d") is None
    clock.now += 40
    assert took(limits, "/route-jobs", "d")


def test_what_a_client_is_refused_is_not_counted_against_the_webs_work() -> None:
    limits = WebLimits(Clock(), work=1, web_work=3)
    for _ in range(50):
        took(limits, "/route-jobs", "greedy")
    assert took(limits, "/route-jobs", "b")
    assert took(limits, "/route-jobs", "c")
    assert not took(limits, "/route-jobs", "d")


REFUSED_BY_THE_API = (422, 400, 401, 404, 409, 413, 429, 307, 308, 301)
FAILED_IN_THE_DOING = (500, 502, 503, 504)


def test_work_the_api_refused_is_given_back_to_the_web() -> None:
    # X1: three addresses sending bodies the API refuses must not stop
    # everybody else from drawing. Their own minute is spent all the same.
    # S1: a redirect (a path written with a final slash) is no work either.
    limits = WebLimits(Clock(), work=12, web_work=2)
    for client in ("a", "b", "c"):
        for status in REFUSED_BY_THE_API:
            assert took(limits, "/route-jobs", client, status)
        assert took(limits, "/route-jobs", client, 422)
        assert took(limits, "/route-jobs", client, 422)
        assert not took(limits, "/route-jobs", client)
    assert took(limits, "/route-jobs", "d", 202)
    assert took(limits, "/shape-readings", "e", 200)
    assert not took(limits, "/route-jobs", "f")


def test_work_that_failed_in_the_doing_stays_counted() -> None:
    # S2: a 503 after looking for the map, a 500 of the engine: the work
    # was done, or tried. With many addresses only the web's count holds.
    for status in FAILED_IN_THE_DOING:
        limits = WebLimits(Clock(), work=1, web_work=2)
        assert took(limits, "/routes", "a", status)
        assert took(limits, "/routes", "b", status)
        assert not took(limits, "/routes", "c"), status


def test_work_is_counted_while_it_runs_not_when_it_is_answered() -> None:
    # S2, the burst: a hundred addresses asking at once, before the first
    # of them is answered. Only the web's 30 are let in.
    limits = WebLimits(Clock(), work=10, web_work=30)
    let_in = [
        limits.refused("POST", "/routes", f"10.0.{n}.1") is None for n in range(100)
    ]
    assert let_in.count(True) == 30
    assert let_in[:30] == [True] * 30
    # And a request that is never answered (the API fell over) stays so.
    assert limits.refused("POST", "/route-jobs", "another") is not None


def test_a_hit_is_given_back_only_to_the_minute_it_was_counted_in() -> None:
    # A body sent slowly: counted in one minute, refused in the next. It
    # frees nothing there, or bad bodies would buy room past the web's cap.
    clock = Clock()
    limits = WebLimits(clock, work=10, web_work=2)
    assert limits.refused("POST", "/route-jobs", "slow") is None
    counted = limits.mark()
    clock.now += 61
    assert took(limits, "/route-jobs", "a")
    assert took(limits, "/route-jobs", "b")
    limits.answered("POST", "/route-jobs", 422, counted)
    assert not took(limits, "/route-jobs", "c")


def test_nothing_is_given_back_twice_nor_below_nothing() -> None:
    clock = Clock()
    limits = WebLimits(clock, work=10, web_work=1)
    # With nothing counted, an answer frees nothing.
    limits.answered("POST", "/route-jobs", 422, limits.mark())
    assert took(limits, "/route-jobs", "a")
    assert not took(limits, "/route-jobs", "b")
    # An answer without its mark (never counted here) frees nothing.
    limits.answered("POST", "/route-jobs", 422)
    assert not took(limits, "/route-jobs", "c")


def test_only_work_is_counted_as_work_and_given_back_as_work() -> None:
    limits = WebLimits(Clock(), web_work=1)
    # None of these is work: nothing is counted on the way in.
    for method, path in (
        ("GET", "/route-jobs/abc"),
        ("GET", "/route-jobs"),
        ("DELETE", "/route-jobs/abc"),
        ("POST", "/session"),
        ("GET", "/places"),
    ):
        assert limits.refused(method, path, "a") is None
    # Work, however the path was spelled.
    assert limits.refused("POST", "/Route-Jobs/", "a") is None
    counted = limits.mark()
    assert limits.refused("POST", "/route-jobs", "b") is not None
    # And none of these answers gives it back.
    for method, path in (
        ("GET", "/route-jobs/abc"),
        ("DELETE", "/route-jobs/abc"),
        ("POST", "/session"),
        ("POST", "/stroke-matches"),
    ):
        limits.answered(method, path, 404, counted)
    assert limits.refused("POST", "/route-jobs", "b") is not None
    limits.answered("POST", "/ROUTE-JOBS/", 307, counted)
    assert limits.refused("POST", "/route-jobs", "b") is None


def test_a_themed_route_stopped_by_the_day_of_searches_frees_its_place() -> None:
    # It never reaches the API: the web's work is not spent by it.
    limits = WebLimits(Clock(), web_work=1, searches_a_client_a_day=1)
    assert limits.refused("GET", "/places", "a") is None
    for _ in range(3):
        off = limits.refused("POST", "/themed-route-jobs", "a")
        assert off is not None and off.status_code == 503
    assert took(limits, "/route-jobs", "b")


def test_a_themed_route_stopped_by_the_webs_work_spends_no_search() -> None:
    # X2: the web's work is asked before the day of the searches.
    limits = WebLimits(Clock(), web_work=1, searches_a_client_a_day=1, searches_a_day=1)
    assert took(limits, "/route-jobs", "a")
    for _ in range(5):
        stopped = limits.refused("POST", "/themed-route-jobs", "b")
        assert stopped is not None and stopped.status_code == 429
    assert len(limits.client_searches_a_day) == 0
    assert not limits.searches_a_day.full("web")
    # "b" still has its search of the day, and the web its own.
    assert limits.refused("GET", "/places", "b") is None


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
    assert cities.json()["error"]["message"] == SEARCH_OFF["/cities"]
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


def test_bodies_the_api_refuses_do_not_stop_the_web_from_drawing() -> None:
    # X1, through the API: the count is of what the API took.
    client = api(WebLimits(Clock(), work=5, web_work=2))
    for _ in range(4):
        assert client.post("/shape-readings", headers=WEB).status_code == 422
    assert client.post("/shape-readings", json={"text": "x"}, headers=WEB).json() == {
        "shape": "read"
    }
    # The client's own minute counted all five; another client draws on.
    assert client.post("/shape-readings", json={}, headers=WEB).status_code == 429
    other = api(WebLimits(Clock(), work=5, web_work=2))
    for _ in range(3):
        other.post("/shape-readings", headers=WEB)
    assert other.post("/route-jobs", headers=WEB).status_code == 200
    assert other.post("/route-jobs", headers=WEB).status_code == 200
    stopped = other.post("/route-jobs", headers=WEB)
    assert (stopped.status_code, code(stopped)) == (429, "too_many_requests")
    assert stopped.headers["access-control-allow-origin"] == WEB_ORIGIN
    # A phone is not counted, and not stopped.
    for _ in range(5):
        assert other.post("/route-jobs", headers=PHONE).status_code == 200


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
    *[("POST", "/stroke-matches")] * 4,
    ("GET", "/stroke-matches"),
    *[("POST", "/way-back")] * 3,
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
        web_work=1,
        strokes=1,
        web_strokes=1,
        searches_a_client_a_day=1,
        searches_a_day=1,
        preflights=1,
        max_clients=1,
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
        # A stroke has a body, and a phone says which it is (X-Phone-Id).
        sent: dict[str, Any] = {"headers": {**headers, "X-Phone-Id": "phone-1"}}
        if (method, path) == ("POST", "/stroke-matches"):
            sent["json"] = {"stroke": "drawn"}
        old = before.request(method, path, follow_redirects=False, **sent)
        new = now.request(method, path, follow_redirects=False, **sent)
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
    assert ("/way-back", 200) in seen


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


# --- What a page reaches with the public key and no account (scan G5-7) ---

# web_limits.py says what the web is refused (NOT_FOR_WEB): every other
# route answers the web's key, and that key is in the page's JavaScript.
# A route that asks for an account is still closed to who merely copied the
# key: the cookie is not theirs. A route that asks for none is open to
# them. So those are named here, one by one: a new route that answers
# without an account fails this test until somebody has decided, for that
# route, that a page may call it so — and given it a limit in web_limits.py
# when it costs (SEARCHES, WORK), or a line in NOT_FOR_WEB.
#
# A route that asks for an account needs no line here, and a new one passes
# by itself: this is not a list every change to the API has to touch.
OPEN_WITHOUT_AN_ACCOUNT: frozenset[str] = frozenset(
    {
        "POST /accounts",
        "GET /catalog",
        "GET /cities",
        "GET /city-photos/{name}",
        "GET /city-suggestions",
        "GET /contests",
        "GET /contests/current",
        "GET /contests/{contest_id}/entries",
        "POST /course",
        "GET /feedback",
        "GET /flying-sites",
        "GET /flying-sites/{site_id}",
        "GET /flying-sites/{site_id}/history",
        "GET /game/catalog",
        "POST /gpx",
        "GET /health",
        "POST /image-outline-edits",
        "POST /image-outlines",
        "POST /image-route-jobs",
        "POST /kept-routes",
        "GET /live",
        "GET /live/checkin",
        "GET /muw-routes",
        "GET /muw-routes/{route_id}",
        "GET /nearby-cities",
        "GET /phone-zones/{network}",
        "POST /phone-zones/{network}/places",
        "GET /place-photos",
        "GET /places",
        "GET /post",
        "GET /recommended-routes",
        "GET /recommended-routes/{route_id}",
        "POST /route-directions",
        "POST /route-jobs",
        "DELETE /route-jobs/{job_id}",
        "GET /route-jobs/{job_id}",
        "POST /routes",
        "POST /session",
        "GET /session/providers",
        "POST /session/{provider}",
        "POST /shape-readings",
        "POST /signals",
        "GET /ski-resorts",
        "GET /ski-resorts/{resort_id}",
        "GET /ski-resorts/{resort_id}/icon",
        "GET /ski-resorts/{resort_id}/weather",
        "GET /strava/callback",
        "GET /stroke-matches",
        "POST /stroke-matches",
        "GET /style",
        "POST /style/tags/{tag_id}/open",
        "POST /style/tags/{tag_id}/shop",
        "GET /style/{post_id}",
        "GET /style/{post_id}/image",
        "POST /themed-route-jobs",
        "GET /themed-route-jobs/{job_id}",
        "POST /track-scores",
        "GET /water-sport-spots",
        "GET /water-sport-spots/{spot_id}",
        "POST /way-back",
        "GET /winds",
        "GET /winds/surface",
    }
)

# Routes that ask for an account too, but only after asking whether what
# they serve is on: Strava, the model of the food photos, the folder of the
# media (the copy of one's data, the photos of the messages). All of it is
# off in the tests, so here they answer 503 or 404 before they ask who is
# calling. In their code the account is asked right after (`current_user`).
BEHIND_A_SWITCH_THAT_IS_OFF_HERE: frozenset[str] = frozenset(
    {
        "GET /me/activities/{key}/strava",
        "POST /me/activities/{key}/strava",
        "POST /me/strava/connect",
        "POST /me/food-photo-readings",
        "GET /me/food-photo-readings/{reading_id}",
        "GET /me/data-copy",
        "POST /me/data-copy",
        "GET /me/data-copy/file",
        "POST /me/message-media",
        "PUT /me/message-media/{media_id}/poster",
        "GET /message-media/{media_id}",
        "GET /message-media/{media_id}/poster",
    }
)

# The POSTs open without an account that are not in WORK (the engine and
# the model, with the web's budgets) nor in STROKES (a stroke drawn by
# hand, with budgets of its own): each with why. A new open POST goes in
# one of those, or here with its reason.
LIGHT_POSTS: dict[str, str] = {
    "/accounts": "signing up: the accounts' own limits (accounts.py)",
    "/session": "signing in: the limit on wrong passwords (accounts.py)",
    "/session/{provider}": "refused to the web (web_session.py)",
    "/gpx": "writes a file from the route in the request; no engine, nothing kept",
    "/course": "as /gpx, for a watch: no engine, nothing kept, 4 MB at most",
    "/kept-routes": "reads the routes already drawn: no job, no zone, no engine",
    "/signals": "one line of the insights, with a gate of its own",
    "/track-scores": "compares two lines of the request: no graph is read",
    "/style/tags/{tag_id}/open": "counts an opening",
    "/style/tags/{tag_id}/shop": "counts an opening, answers a link",
    # Refused to the web already (NOT_FOR_WEB): for the phones only.
    "/phone-zones/{network}/places": "not for the web",
    "/way-back": "not for the web: guidance while recording (liveRecording)",
}


def answers_without_an_account(monkeypatch: pytest.MonkeyPatch) -> set[str]:
    """Every route of the API as `main` starts it that does not answer «not
    signed in» to a request with no session: «GET /places»."""
    # Every route is asked once: the limit on POSTs would answer for them.
    monkeypatch.setenv(LIMIT_VARIABLE, "0")
    started: list[FastAPI] = []
    monkeypatch.setattr(entry.uvicorn, "run", lambda app, **k: started.append(app))
    entry.main([])
    app = started[0]
    # With a database every account route asks who is calling; without
    # one (as here) they would all answer 503 first, and look alike. So a
    # database that is there and holds nothing real: a route that asks for
    # an account answers «not signed in» before it touches it.
    app.dependency_overrides[accounts_of] = lambda: MagicMock()
    client = TestClient(app, raise_server_exceptions=False)
    found: set[str] = set()
    logging.disable(logging.CRITICAL)
    try:
        for path, operations in sorted(app.openapi()["paths"].items()):
            for method in operations:
                answer = client.request(method.upper(), re.sub(r"\{[^}]+\}", "1", path))
                if (answer.status_code, code_or_none(answer)) != (401, "not_signed_in"):
                    found.add(f"{method.upper()} {path}")
    finally:
        logging.disable(logging.NOTSET)
    return found


def code_or_none(answer: Any) -> str | None:
    try:
        body = answer.json()
    except ValueError:
        return None
    error = body.get("error") if isinstance(body, dict) else None
    return error.get("code") if isinstance(error, dict) else None


def test_a_route_open_without_an_account_was_decided_on_purpose(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    found = answers_without_an_account(monkeypatch)
    known = OPEN_WITHOUT_AN_ACCOUNT | BEHIND_A_SWITCH_THAT_IS_OFF_HERE
    new = sorted(found - known)
    assert not new, (
        f"{new} answer a request with no account. The web app's key is public "
        "(web_limits.py): decide for each whether a page may call it with no "
        "account; give it a limit in web_limits.py if it costs (SEARCHES, "
        "WORK) or a line in NOT_FOR_WEB; then add it to OPEN_WITHOUT_AN_ACCOUNT "
        "in this file. If it does ask for an account, after a switch that is "
        "off in the tests, it goes in BEHIND_A_SWITCH_THAT_IS_OFF_HERE."
    )
    gone = sorted(known - found)
    assert not gone, f"{gone}: no longer in the API, or now asks for an account"
    assert not OPEN_WITHOUT_AN_ACCOUNT & BEHIND_A_SWITCH_THAT_IS_OFF_HERE


def path_of(route: str) -> str:
    return route.split(" ", 1)[1]


def test_what_the_web_is_refused_of_the_open_routes() -> None:
    # The rest of OPEN_WITHOUT_AN_ACCOUNT is what a copied key reaches.
    refused = {
        route for route in OPEN_WITHOUT_AN_ACCOUNT if not_for_web(path_of(route))
    }
    assert refused == {
        "GET /phone-zones/{network}",
        "POST /phone-zones/{network}/places",
        "POST /way-back",
    }


def test_an_open_post_is_work_with_a_budget_or_is_said_to_be_light() -> None:
    posts = {
        path_of(route) for route in OPEN_WITHOUT_AN_ACCOUNT if route.startswith("POST ")
    }
    assert posts == WORK | STROKES | set(LIGHT_POSTS)
    assert not WORK & STROKES
    assert not (WORK | STROKES) & set(LIGHT_POSTS)
    # What reads the streets with no account, and is not refused, has a
    # budget for all the web: none of it is merely «light».
    assert "/stroke-matches" in STROKES
    assert all(reason.strip() for reason in LIGHT_POSTS.values())


def test_the_searches_are_open_and_have_their_budget() -> None:
    # What spends the place search's quota with no account is all limited.
    assert {f"GET {path}" for path in SEARCHES} <= OPEN_WITHOUT_AN_ACCOUNT


def test_the_routes_behind_a_switch_ask_for_an_account_in_their_code() -> None:
    # They cannot be asked here; their code is read instead: the function
    # that serves each takes the account (`current_user`, or its alias Me).
    sources = {
        "/me/activities/{key}/strava": "strava.py",
        "/me/strava/connect": "strava.py",
        "/me/food-photo-readings": "food_photos.py",
        "/me/food-photo-readings/{reading_id}": "food_photos.py",
        "/me/data-copy": "data_copy.py",
        "/me/data-copy/file": "data_copy.py",
        "/me/message-media": "message_media.py",
        "/me/message-media/{media_id}/poster": "message_media.py",
        "/message-media/{media_id}": "message_media.py",
        "/message-media/{media_id}/poster": "message_media.py",
    }
    assert {path_of(route) for route in BEHIND_A_SWITCH_THAT_IS_OFF_HERE} == set(
        sources
    )
    package = Path(app_module.__file__).parent
    for path, name in sources.items():
        source = (package / name).read_text(encoding="utf-8")
        declared = [m.end() for m in re.finditer(re.escape(f'"{path}"'), source)]
        assert declared, path
        for at in declared:
            # From the route's line to the end of the function's signature.
            signature = source[at : source.index(") ->", at)]
            assert re.search(r"Depends\(current_user\)|\buser: Me\b", signature), path


# --- Strokes drawn by hand, and the way back (asked 2026-12-10) ---


def stroke(limits: WebLimits, client: str, status: int = 200) -> bool:
    """One stroke as web_session.py passes it: let in, then answered."""
    if limits.refused("POST", "/stroke-matches", client) is not None:
        return False
    limits.answered("POST", "/stroke-matches", status, limits.mark())
    return True


def test_a_client_draws_its_strokes_a_minute_and_no_more() -> None:
    clock = Clock()
    limits = WebLimits(clock, strokes=3)
    assert [stroke(limits, "a") for _ in range(4)] == [True, True, True, False]
    stopped = limits.refused("POST", "/stroke-matches", "a")
    assert stopped is not None and stopped.status_code == 429
    assert stopped.headers["retry-after"] == "60"
    # Another client draws on, and the first again a minute later.
    assert stroke(limits, "b")
    clock.now += 60
    assert stroke(limits, "a")


def test_strokes_never_spend_the_work_nor_the_work_the_strokes() -> None:
    # A person drawing a word by hand must not use up everybody's routes.
    limits = WebLimits(Clock(), work=2, web_work=2, strokes=50, web_strokes=50)
    for _ in range(40):
        assert stroke(limits, "a")
    assert took(limits, "/route-jobs", "a")
    assert took(limits, "/route-jobs", "b")
    # The web's work is spent: the strokes go on.
    assert not took(limits, "/route-jobs", "c")
    assert stroke(limits, "c")


def test_all_the_web_together_has_its_strokes_a_minute() -> None:
    clock = Clock()
    limits = WebLimits(clock, strokes=2, web_strokes=3)
    for client in ("a", "b", "c"):
        assert stroke(limits, client)
    clock.now += 20
    stopped = limits.refused("POST", "/stroke-matches", "d")
    assert stopped is not None and stopped.status_code == 429
    assert stopped.headers["retry-after"] == "40"
    # Drawing a route, searching and reading go on.
    assert limits.refused("POST", "/route-jobs", "d") is None
    assert limits.refused("GET", "/places", "d") is None
    assert limits.refused("GET", "/stroke-matches", "d") is None
    clock.now += 40
    assert stroke(limits, "d")


def test_strokes_the_api_refused_are_given_back_to_the_web() -> None:
    limits = WebLimits(Clock(), strokes=12, web_strokes=2)
    for client in ("a", "b", "c"):
        for status in REFUSED_BY_THE_API:
            assert stroke(limits, client, status)
    assert stroke(limits, "d")
    assert stroke(limits, "e")
    assert not stroke(limits, "f")


def test_strokes_that_failed_or_are_still_drawn_stay_counted() -> None:
    for status in FAILED_IN_THE_DOING:
        limits = WebLimits(Clock(), strokes=1, web_strokes=2)
        assert stroke(limits, "a", status)
        assert stroke(limits, "b", status)
        assert not stroke(limits, "c"), status
    # The burst: before any stroke is answered, the web's 300 and no more.
    limits = WebLimits(Clock())
    let_in = [
        limits.refused("POST", "/stroke-matches", f"10.{n // 250}.{n % 250}.1") is None
        for n in range(400)
    ]
    assert let_in.count(True) == WEB_STROKES_PER_MINUTE


def test_the_probe_of_the_strokes_is_a_request_as_any_other() -> None:
    # GET /stroke-matches asks whether the server matches strokes at all:
    # it is no stroke, for the client's minute or for the web's.
    limits = WebLimits(Clock(), strokes=5, web_strokes=2)
    assert stroke(limits, "a")
    for _ in range(20):
        assert limits.refused("GET", "/stroke-matches", "a") is None
        limits.answered("GET", "/stroke-matches", 204, limits.mark())
    assert stroke(limits, "a")
    assert not stroke(limits, "a")


def test_strokes_through_the_api_are_limited_for_the_web_alone() -> None:
    client = api(WebLimits(Clock(), strokes=2, web_strokes=5))
    drawn = {"stroke": "drawn"}
    assert client.post("/stroke-matches", json=drawn, headers=WEB).status_code == 200
    assert client.post("/stroke-matches", json=drawn, headers=WEB).status_code == 200
    stopped = client.post("/stroke-matches", json=drawn, headers=WEB)
    assert (stopped.status_code, code(stopped)) == (429, "too_many_requests")
    assert stopped.headers["access-control-allow-origin"] == WEB_ORIGIN
    assert client.get("/stroke-matches", headers=WEB).status_code == 204
    # A phone is never counted, nor stopped.
    for _ in range(10):
        assert (
            client.post("/stroke-matches", json=drawn, headers=PHONE).status_code == 200
        )


def test_the_way_back_is_not_for_the_web_and_is_the_phones_as_ever() -> None:
    assert not_for_web("/way-back")
    assert "/way-back" in NOT_FOR_WEB["liveRecording"]
    limits = WebLimits(Clock(), requests=1)
    client = api(limits)
    refused = client.post("/way-back", headers={**WEB, "X-Phone-Id": "made-up"})
    assert (refused.status_code, code(refused)) == (404, "http_error")
    # Refused before it is counted: nothing of the web's minute is spent.
    assert client.get("/thing", headers=WEB).status_code == 200
    # The phone is answered, with the id it sent, as many times as it asks.
    for _ in range(5):
        answer = client.post("/way-back", headers={**PHONE, "X-Phone-Id": "phone-1"})
        assert (answer.status_code, answer.json()) == (
            200,
            {"way": "back", "phone": "phone-1"},
        )


def test_the_whole_api_answers_the_phones_the_way_back_and_the_strokes_as_before(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # The real routes, with and without the web app on the server.
    monkeypatch.setenv(KEY_VARIABLE, KEY)
    without = TestClient(create_app(UNUSED))
    monkeypatch.setenv(WEB_KEY_VARIABLE, WEB_KEY)
    with_web = TestClient(create_app(UNUSED))
    phone = {**PHONE, "X-Phone-Id": "phone-1"}
    for method, path in (
        ("POST", "/way-back"),
        ("POST", "/stroke-matches"),
        ("GET", "/stroke-matches"),
    ):
        for _ in range(3):
            old = without.request(method, path, headers=phone)
            new = with_web.request(method, path, headers=phone)
            assert (new.status_code, new.content) == (
                old.status_code,
                old.content,
            ), path
            assert old.status_code != 404, path
    # The web: the way back is a path the API does not have, the probe of
    # the strokes answers, and a stroke reaches the API (its own 422).
    assert with_web.post("/way-back", headers=WEB).status_code == 404
    assert with_web.get("/stroke-matches", headers=WEB).status_code == 204
    assert with_web.post("/stroke-matches", headers=WEB).status_code == 422


def test_a_redirect_is_given_back_through_the_api() -> None:
    # S1: «POST /route-jobs/», with its final slash and no body, is a job
    # for the counts (`plain`), and the router answers a redirect without
    # reading anything. Ten of them must not use up the web's work.
    client = api(WebLimits(Clock(), work=50, web_work=2, strokes=50, web_strokes=2))
    for path in ("/route-jobs/", "/stroke-matches/"):
        for _ in range(10):
            sent = client.post(path, headers=WEB, follow_redirects=False)
            assert sent.status_code == 307, path
    assert client.post("/route-jobs", headers=WEB).status_code == 200
    assert client.post("/route-jobs", headers=WEB).status_code == 200
    assert client.post("/route-jobs", headers=WEB).status_code == 429
    drawn = {"stroke": "drawn"}
    assert client.post("/stroke-matches", json=drawn, headers=WEB).status_code == 200
    assert client.post("/stroke-matches", json=drawn, headers=WEB).status_code == 200
    assert client.post("/stroke-matches", json=drawn, headers=WEB).status_code == 429


def test_work_the_api_failed_on_stays_counted_through_the_api() -> None:
    limits = WebLimits(Clock(), work=50, web_work=2)
    app = FastAPI()

    @app.post("/routes")
    def routes() -> JSONResponse:
        return JSONResponse({"error": {"code": "map_data_unavailable"}}, 503)

    protect(app, Access(key=KEY, posts_per_minute=0))
    install_web_session(app, WebAccess(key=WEB_KEY), limits)
    client = TestClient(app)
    assert client.post("/routes", headers=WEB).status_code == 503
    assert client.post("/routes", headers=WEB).status_code == 503
    assert client.post("/routes", headers=WEB).status_code == 429
    # A phone is asked none of this.
    assert client.post("/routes", headers=PHONE).status_code == 503


def test_a_budget_gives_back_one_hit_of_its_own_window() -> None:
    clock = Clock()
    budget = Budget(2, 60.0, clock)
    assert budget.wait_s("a") == 0
    assert budget.wait_s("a") == 0
    assert budget.wait_s("a") > 0
    budget.give_back("a", clock.now)
    assert budget.wait_s("a") == 0
    # Not another client's, not one that was never counted.
    budget.give_back("b", clock.now)
    assert budget.wait_s("a") > 0
    # Not a hit counted before this window began.
    clock.now += 60
    assert budget.wait_s("a") == 0
    assert budget.wait_s("a") == 0
    budget.give_back("a", clock.now - 30)
    assert budget.wait_s("a") > 0
    # Never below nothing: three given back, two to count again.
    for _ in range(3):
        budget.give_back("a", clock.now)
    assert budget.wait_s("a") == 0
    assert budget.wait_s("a") == 0
    assert budget.wait_s("a") > 0


# --- The body first, then the web's count (review R1) ---

# For a body that must not come: the wait ends in milliseconds.
NEVER_COMES_S = 0.02
# For a body that does come: wide, so that a slow machine cannot fail it.
COMES_S = 60.0


class Sent:
    """What the middleware answered: nothing at all when it sent nothing."""

    def __init__(self) -> None:
        self.messages: list[dict[str, Any]] = []

    async def __call__(self, message: dict[str, Any]) -> None:
        self.messages.append(message)

    @property
    def status(self) -> int | None:
        return self.messages[0]["status"] if self.messages else None

    @property
    def headers(self) -> dict[str, str]:
        return {
            name.decode().lower(): value.decode()
            for name, value in (self.messages[0]["headers"] if self.messages else [])
        }


def pieces(*parts: bytes) -> Any:
    """A `receive` that gives a body in `parts`, then waits for ever, as a
    server whose client stays there."""
    left = list(parts)

    async def receive() -> dict[str, Any]:
        if not left:
            await asyncio.Event().wait()
        part = left.pop(0)
        return {"type": "http.request", "body": part, "more_body": bool(left)}

    return receive


async def never() -> dict[str, Any]:
    """A `receive` whose body never comes: the request is held open."""
    await asyncio.Event().wait()
    raise AssertionError("unreachable")


class Behind:
    """The API behind the middleware: it reads the body it is given and
    answers `status`."""

    def __init__(self, status: int = 202) -> None:
        self.status = status
        self.bodies: list[bytes] = []
        self.receives: list[Any] = []

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        self.receives.append(receive)
        body = b""
        while True:
            message = await receive()
            if message["type"] != "http.request":
                return
            body += message.get("body", b"")
            if not message.get("more_body", False):
                break
        self.bodies.append(body)
        await JSONResponse({"job": "made"}, self.status)(scope, receive, send)


def web_app(
    limits: WebLimits, wait_s: float = COMES_S, status: int = 202
) -> tuple[WebSession, Behind]:
    behind = Behind(status)
    return WebSession(behind, WebAccess(key=WEB_KEY), limits, wait_s), behind


async def post(
    app: WebSession,
    path: str,
    receive: Any,
    *,
    client: str = "203.0.113.1",
    headers: dict[str, str] | None = None,
) -> Sent:
    sent = Sent()
    asked = WEB if headers is None else headers
    scope = {
        "type": "http",
        "method": "POST",
        "path": path,
        "query_string": b"",
        "headers": [(k.lower().encode(), v.encode()) for k, v in asked.items()],
        "client": (client, 50000),
    }
    await app(scope, receive, sent)
    return sent


def test_the_numbers_of_the_bodies() -> None:
    # Agreed with the Coordinatore on 2026-12-10/13 (reviews R1, F1, F2, G1).
    assert (BODY_WAIT_S, BODY_SLOWEST_BYTES_S, BODY_WAIT_MOST_S) == (5.0, 50_000, 90.0)
    assert (BODIES_AT_ONCE, BODIES_AT_ONCE_A_CLIENT) == (60, 4)
    # A person sends one photo at a time.
    assert (LARGE_BODIES_AT_ONCE, LARGE_BODIES_AT_ONCE_A_CLIENT) == (10, 1)
    assert (MAX_BODY_BYTES, LARGE_BODY_BYTES) == (16_000_000, 1_000_000)
    # The largest is the size Caddy gives the paths that are not media.
    caddy = (REPO / "deploy" / "Caddyfile").read_text(encoding="utf-8")
    assert re.search(r"request_body @other \{\s*max_size 16MB", caddy)
    assert max(BODY_BYTES.values()) == MAX_BODY_BYTES
    # What is read at once stays far below the memory the server has free
    # (666 MB with the photos' model loaded): 160 MB and 60 MB at most.
    assert LARGE_BODIES_AT_ONCE * MAX_BODY_BYTES <= 160_000_000
    assert BODIES_AT_ONCE * LARGE_BODY_BYTES <= 60_000_000


# The strings a request's schema gives no length (no maxLength): each with
# the most it is ever accepted with, and what refuses a longer one. The
# models take them as they come; the handlers refuse them. For the web the
# size of the body (BODY_BYTES) is what bounds them first. A new string
# without a length fails the test below until it has a line here.
UNSIZED_STRINGS: dict[str, int] = {
    # Names of the API's own lists (shapes, sports, styles, placements):
    # an unknown one is a 422; the longest known is far shorter.
    "shape": 64,
    "activity": 64,
    "style": 64,
    "placement": 64,
    # words.MAX_WORD_LETTERS letters, and a word may be spelled with spaces.
    "word": 4 * schemas.MAX_WORD_LETTERS,
    # shaperoute_ai.reading.MAX_TEXT_LENGTH characters, four bytes each.
    "text": 4 * schemas.MAX_TEXT_LENGTH,
}
# The lists of lines a schema gives no length inside (no maxItems on the
# inner list): the points they may hold **in all**, which the engine
# checks (image_outline.py, outline_edits.py; the fields' descriptions).
UNSIZED_LINES: dict[str, int] = {
    "strokes": schemas.MAX_DETAIL_POINTS,
    "image_strokes": schemas.MAX_DETAIL_POINTS,
    "pieces": schemas.MAX_SUBJECT_POINTS,
}


class NoEnd(Exception):
    """A schema that sets no end to a value, and nothing here says one."""


def schema_bound(
    schema: dict[str, Any], schemas_: dict[str, Any], name: str = "", depth: int = 0
) -> int:
    """About the most bytes a JSON value of `schema` can be. Raises NoEnd
    for a string with no maxLength or a list with no maxItems that is not
    named in UNSIZED_STRINGS or UNSIZED_LINES."""
    if depth > 12:
        raise NoEnd(f"{name}: too deep")
    if "$ref" in schema:
        inner = schemas_[schema["$ref"].split("/")[-1]]
        return schema_bound(inner, schemas_, name, depth + 1)
    for some in ("anyOf", "oneOf"):
        if some in schema:
            return max(
                schema_bound(one, schemas_, name, depth + 1) for one in schema[some]
            )
    kind = schema.get("type")
    if kind == "string":
        if "enum" in schema:
            return max(len(str(one)) for one in schema["enum"]) + 2
        if "maxLength" in schema:
            return int(schema["maxLength"]) + 2
        if name in UNSIZED_STRINGS:
            return UNSIZED_STRINGS[name] + 2
        raise NoEnd(f"the string «{name}» has no maxLength")
    if kind in ("number", "integer"):
        return 25
    if kind in ("boolean", "null"):
        return 5
    if kind == "array":
        if "prefixItems" in schema:
            each = [
                schema_bound(one, schemas_, name, depth + 1)
                for one in schema["prefixItems"]
            ]
            return sum(one + 1 for one in each) + 2
        items = schema.get("items") or {}
        if name in UNSIZED_LINES and items.get("type") == "array":
            # Lines of points: so many points in all, however they are
            # split among the lines the schema counts.
            point = schema_bound(items.get("items") or {}, schemas_, name, depth + 2)
            lines = int(schema["maxItems"])
            return UNSIZED_LINES[name] * (point + 1) + lines * 3 + 2
        if "maxItems" not in schema:
            raise NoEnd(f"the list «{name}» has no maxItems")
        inside = schema_bound(items, schemas_, name, depth + 1)
        return int(schema["maxItems"]) * (inside + 1) + 2
    if kind == "object" or "properties" in schema:
        fields = schema.get("properties", {})
        return (
            sum(len(field) + 4 for field in fields)
            + sum(
                schema_bound(one, schemas_, field, depth + 1)
                for field, one in fields.items()
            )
            + 2
        )
    raise NoEnd(f"«{name}» is of no kind this test knows: {sorted(schema)}")


def test_each_body_may_be_as_large_as_its_schema_lets_it_and_no_more() -> None:
    # F2: one size for each path, taken from what the API itself accepts.
    assert set(BODY_BYTES) == WORK | STROKES
    contract = create_app(UNUSED).openapi()
    schemas_ = contract["components"]["schemas"]
    # Every one of them is in the contract: a path that is not there is a
    # failure, not a path left unmeasured.
    assert set(BODY_BYTES) <= set(contract["paths"])
    bounds = {
        path: schema_bound(
            contract["paths"][path]["post"]["requestBody"]["content"][
                "application/json"
            ]["schema"],
            schemas_,
        )
        for path in BODY_BYTES
    }
    for path, most in bounds.items():
        # Room for the largest request the API takes, and not far more
        # than that, unless the size is small anyway.
        assert most <= BODY_BYTES[path], (path, most)
        assert BODY_BYTES[path] <= max(100_000, 10 * most), (path, most)
    # Only one of them carries a photo, and only two may be large at all.
    assert [path for path, most in bounds.items() if most > 5_000_000] == [
        "/image-outlines"
    ]
    assert {path for path in BODY_BYTES if path_bytes(path) > LARGE_BODY_BYTES} == {
        "/image-outlines",
        "/route-directions",
    }


def test_a_schema_with_no_end_fails_the_measure() -> None:
    # The measure has no way out: what sets no end must be named.
    with pytest.raises(NoEnd, match="note"):
        schema_bound({"properties": {"note": {"type": "string"}}}, {})
    with pytest.raises(NoEnd, match="tags"):
        schema_bound(
            {"properties": {"tags": {"type": "array", "items": {"type": "integer"}}}},
            {},
        )
    with pytest.raises(NoEnd, match="odd"):
        schema_bound({"properties": {"odd": {"description": "anything"}}}, {})
    # Named, they are measured.
    assert schema_bound({"properties": {"shape": {"type": "string"}}}, {}) == 9 + 68
    lines = {
        "type": "array",
        "maxItems": 100,
        "items": {
            "type": "array",
            "items": {
                "type": "array",
                "prefixItems": [{"type": "number"}, {"type": "number"}],
            },
        },
    }
    measured = schema_bound({"properties": {"strokes": lines}}, {})
    assert measured == 11 + 2 + schemas.MAX_DETAIL_POINTS * 55 + 300 + 2
    # Not named, the same lines have no end.
    with pytest.raises(NoEnd, match="other"):
        schema_bound({"properties": {"other": lines}}, {})


def test_the_size_to_read_is_what_is_declared_and_no_more_than_the_path() -> None:
    assert path_bytes("/Image-Outlines/") == MAX_BODY_BYTES
    assert path_bytes("/stroke-matches") == 100_000
    assert path_bytes("/not-one-of-them") == min(BODY_BYTES.values())
    # As large as it says, never more than its path carries.
    assert most_bytes("/image-outlines", 13_400_000) == 13_400_000
    assert most_bytes("/image-outlines", 20_000) == 20_000
    assert most_bytes("/stroke-matches", 20_000) == 20_000
    assert most_bytes("/stroke-matches", 0) == 0
    # Saying nothing (sent in chunks), what its path may carry (H1).
    assert most_bytes("/image-outlines", None) == MAX_BODY_BYTES
    assert most_bytes("/route-directions", None) == 4_000_000
    assert most_bytes("/stroke-matches", None) == 100_000
    # The room: by what is declared, whatever the path (G1).
    for path in BODY_BYTES:
        assert is_large(path, LARGE_BODY_BYTES + 1), path
        assert is_large(path, MAX_BODY_BYTES), path
        assert not is_large(path, LARGE_BODY_BYTES), path
        assert not is_large(path, 0), path
    # Saying nothing: by what the path may carry (H1). Only the two that
    # may be large are read there; a stroke in chunks stays a small body.
    assert {path for path in BODY_BYTES if is_large(path, None)} == {
        "/image-outlines",
        "/route-directions",
    }


def test_the_wait_grows_with_the_bytes_that_arrived_not_with_what_is_declared() -> None:
    # F1 and G1: a least speed on the bytes that are here.
    assert body_wait_s(0) == 5.0
    assert body_wait_s(2_000) == pytest.approx(5.04)
    assert body_wait_s(250_000) == 10.0
    # A photo of 4 MB at 1 Mbit/s (125 000 bytes a second) takes 32 s: at
    # each moment it has more time than it has used.
    for second in range(1, 33):
        assert body_wait_s(second * 125_000) > second
    # The most, 90 s in all, however much arrived.
    assert body_wait_s(4_250_000) == 90.0
    assert body_wait_s(13_400_000) == 90.0
    # The numbers of a test: its own least and most.
    assert body_wait_s(0, 0.02, 60.0) == 0.02
    assert body_wait_s(5_000_000, 0.02, 60.0) == 60.0


def test_a_body_that_never_comes_holds_no_place_of_the_webs() -> None:
    # R1: «POST /route-jobs» with a Content-Length and no body, kept open.
    # Three addresses, ten each: before, they held the web's 30.
    async def scene() -> None:
        limits = WebLimits(Clock(), work=10, web_work=2, bodies_a_client=10)
        app, behind = web_app(limits, NEVER_COMES_S)
        held = await asyncio.gather(
            *[
                post(
                    app,
                    "/route-jobs",
                    never,
                    client=f"203.0.113.{address}",
                    headers={**WEB, "Content-Length": "200"},
                )
                for address in (1, 2, 3)
                for _ in range(10)
            ]
        )
        assert [sent.status for sent in held] == [408] * 30
        assert held[0].headers["access-control-allow-origin"] == WEB_ORIGIN
        assert behind.bodies == []
        # Nothing was counted for the web, and no room is left taken.
        assert len(limits.reading) == 0
        app.body_wait_s = COMES_S
        for address in (4, 5):
            done = await post(
                app, "/route-jobs", pieces(b"{}"), client=f"203.0.113.{address}"
            )
            assert done.status == 202
        full = await post(app, "/route-jobs", pieces(b"{}"), client="203.0.113.6")
        assert full.status == 429
        # The client's own minute was spent by its ten: it is stopped at
        # the door, before anything of an eleventh is waited for.
        again = await post(app, "/route-jobs", never, client="203.0.113.1")
        assert again.status == 429

    asyncio.run(scene())


def test_the_strokes_wait_for_their_body_too() -> None:
    async def scene() -> None:
        limits = WebLimits(Clock(), strokes=10, web_strokes=1)
        app, _ = web_app(limits, NEVER_COMES_S)
        held = await asyncio.gather(
            *[post(app, "/stroke-matches", never) for _ in range(3)]
        )
        assert [sent.status for sent in held] == [408] * 3
        app.body_wait_s = COMES_S
        assert (await post(app, "/stroke-matches", pieces(b"{}"))).status == 202

    asyncio.run(scene())


@pytest.mark.parametrize(
    "parts",
    [
        (b'{"shape": "heart"}',),
        (b'{"sha', b'pe": "he', b'art"}'),
        (b"",),
        (b"", b"{", b"", b"}"),
        tuple(bytes([n % 251]) * 1000 for n in range(64)),
    ],
)
def test_the_api_gets_the_body_as_it_was_sent(parts: tuple[bytes, ...]) -> None:
    async def scene() -> None:
        app, behind = web_app(WebLimits(Clock()))
        sent = await post(app, "/route-jobs", pieces(*parts))
        assert sent.status == 202
        assert behind.bodies == [b"".join(parts)]

    asyncio.run(scene())


def test_the_body_is_handed_over_once_and_then_the_server_speaks_again() -> None:
    async def scene() -> None:
        left = [
            {"type": "http.request", "body": b"abc", "more_body": False},
            {"type": "http.disconnect"},
        ]

        async def receive() -> dict[str, Any]:
            return left.pop(0)

        seen: list[dict[str, Any]] = []

        async def behind(scope: Any, given: Any, send: Any) -> None:
            seen.append(await given())
            seen.append(await given())
            await JSONResponse({}, 202)(scope, given, send)

        app = WebSession(behind, WebAccess(key=WEB_KEY), WebLimits(Clock()), COMES_S)
        await post(app, "/route-jobs", receive)
        assert seen == [
            {"type": "http.request", "body": b"abc", "more_body": False},
            {"type": "http.disconnect"},
        ]

    asyncio.run(scene())


def test_a_body_said_to_be_too_large_is_refused_unread() -> None:
    async def scene() -> None:
        async def unread() -> dict[str, Any]:
            raise AssertionError("not a byte of it is read")

        # A minute as wide as it takes: nine paths asked twice must meet
        # their size, not somebody's ten a minute.
        limits = WebLimits(Clock(), work=1000, strokes=1000, web_work=1)
        app, behind = web_app(limits)
        sent = await post(
            app,
            "/image-outlines",
            unread,
            headers={**WEB, "Content-Length": str(MAX_BODY_BYTES + 1)},
        )
        assert sent.status == 413
        assert sent.headers["access-control-allow-origin"] == WEB_ORIGIN
        assert behind.bodies == []
        # As large as is allowed, it is read; and the web's place was free.
        fits = await post(
            app,
            "/image-outlines",
            pieces(b"x" * 10),
            headers={**WEB, "Content-Length": str(MAX_BODY_BYTES)},
        )
        assert fits.status == 202
        # Each path has its own size: what a photo may be, a stroke may not.
        for address, (path, most) in enumerate(BODY_BYTES.items()):
            over = await post(
                app,
                path,
                unread,
                client=f"198.51.100.{address}",
                headers={**WEB, "Content-Length": str(most + 1)},
            )
            assert over.status == 413, path
            assert str(most) in bytes(over.messages[1]["body"]).decode(), path
        assert (len(limits.reading), len(limits.reading_large)) == (0, 0)

    asyncio.run(scene())


def test_a_photo_that_says_nothing_of_its_size_is_read_all_the_same() -> None:
    # H1: a page declares its body, but should a browser or a proxy send a
    # photo in chunks (no Content-Length) it is not refused for that: read
    # in the room of the large ones, up to what the path may carry.
    async def scene() -> None:
        limits = WebLimits(Clock(), work=50, bodies=0, bodies_a_client=0)
        app, behind = web_app(limits)
        chunk = b"x" * 400_000
        photo = pieces(chunk, chunk, chunk, chunk)
        sent = await post(app, "/image-outlines", photo)
        assert sent.status == 202
        assert behind.bodies == [chunk * 4]
        assert (len(limits.reading), len(limits.reading_large)) == (0, 0)
        # In the large room, so one at a time for a client, as a declared
        # photo; and the room of the small bodies (none, here) is not asked.
        release = asyncio.Event()

        async def slow() -> dict[str, Any]:
            await release.wait()
            return {"type": "http.request", "body": b"{}", "more_body": False}

        first = asyncio.create_task(post(app, "/image-outlines", slow))
        await asyncio.sleep(0)
        assert (len(limits.reading), len(limits.reading_large)) == (0, 1)
        assert (await post(app, "/image-outlines", never)).status == 429
        release.set()
        assert (await first).status == 202

    asyncio.run(scene())


def test_an_undeclared_body_is_still_no_larger_than_its_path_carries(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setitem(BODY_BYTES, "/image-outlines", 1_500_000)

    async def scene() -> None:
        limits = WebLimits(Clock(), work=50)
        app, behind = web_app(limits)
        chunk = b"x" * 400_000
        sent = await post(app, "/image-outlines", pieces(chunk, chunk, chunk, chunk))
        assert sent.status == 413
        assert "1500000" in bytes(sent.messages[1]["body"]).decode()
        assert behind.bodies == []
        assert (len(limits.reading), len(limits.reading_large)) == (0, 0)
        # A stroke in chunks: a small body, in the room of the small ones.
        stroke_ = await post(app, "/stroke-matches", pieces(b"x" * 200_000))
        assert stroke_.status == 413
        assert (await post(app, "/stroke-matches", pieces(b"{}"))).status == 202

    asyncio.run(scene())


def test_a_body_in_chunks_is_read_up_to_the_most_and_no_further(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setitem(BODY_BYTES, "/route-jobs", 10)

    async def scene() -> None:
        limits = WebLimits(Clock(), web_work=1)
        app, behind = web_app(limits)
        given: list[int] = []

        def counting(*parts: bytes) -> Any:
            inner = pieces(*parts)

            async def receive() -> dict[str, Any]:
                given.append(1)
                return await inner()

            return receive

        # No Content-Length: sent in chunks. Eleven bytes in three parts.
        sent = await post(app, "/route-jobs", counting(b"12345", b"678901", b"more"))
        assert sent.status == 413
        assert len(given) == 2
        assert behind.bodies == []
        assert len(limits.reading) == 0
        # Ten bytes are within it, and the web's one place was never taken.
        assert (
            await post(app, "/route-jobs", pieces(b"12345", b"67890"))
        ).status == 202

    asyncio.run(scene())


def test_a_content_length_that_does_not_read_is_no_content_length() -> None:
    async def scene() -> None:
        app, behind = web_app(WebLimits(Clock()))
        for written in ("abc", "-5", "1e9", "", " 12 "):
            sent = await post(
                app,
                "/route-jobs",
                pieces(b"{}"),
                headers={**WEB, "Content-Length": written},
            )
            assert sent.status == 202, written
        assert behind.bodies == [b"{}"] * 5

    asyncio.run(scene())


def test_who_goes_away_while_sending_gets_no_answer_and_counts_for_nothing() -> None:
    async def scene() -> None:
        left = [
            {"type": "http.request", "body": b"{", "more_body": True},
            {"type": "http.disconnect"},
        ]

        async def receive() -> dict[str, Any]:
            return left.pop(0)

        limits = WebLimits(Clock(), web_work=1)
        app, behind = web_app(limits)
        sent = await post(app, "/route-jobs", receive)
        assert sent.messages == []
        assert behind.bodies == []
        assert len(limits.reading) == 0
        assert (await post(app, "/route-jobs", pieces(b"{}"))).status == 202

    asyncio.run(scene())


def test_one_client_reads_a_few_bodies_at_once_and_no_more() -> None:
    async def scene() -> None:
        limits = WebLimits(Clock(), work=50)
        app, _ = web_app(limits)
        release = asyncio.Event()

        async def slow() -> dict[str, Any]:
            await release.wait()
            return {"type": "http.request", "body": b"{}", "more_body": False}

        holding = [
            asyncio.create_task(post(app, "/route-jobs", slow))
            for _ in range(BODIES_AT_ONCE_A_CLIENT)
        ]
        await asyncio.sleep(0)
        assert len(limits.reading) == BODIES_AT_ONCE_A_CLIENT
        # One more from the same address: sent away at once, unread.
        extra = await post(app, "/route-jobs", never)
        assert (extra.status, extra.headers["retry-after"]) == (429, "2")
        # Another client is not held up by them.
        other = await post(app, "/route-jobs", pieces(b"{}"), client="203.0.113.2")
        assert other.status == 202
        release.set()
        assert [sent.status for sent in await asyncio.gather(*holding)] == [202] * len(
            holding
        )
        assert len(limits.reading) == 0

    asyncio.run(scene())


def test_a_client_is_its_address_or_its_64_for_the_bodies_too() -> None:
    async def scene() -> None:
        limits = WebLimits(Clock(), work=50)
        app, _ = web_app(limits)
        release = asyncio.Event()

        async def slow() -> dict[str, Any]:
            await release.wait()
            return {"type": "http.request", "body": b"{}", "more_body": False}

        holding = [
            asyncio.create_task(
                post(app, "/route-jobs", slow, client=f"2001:db8:0:1::{n}")
            )
            for n in range(1, BODIES_AT_ONCE_A_CLIENT + 1)
        ]
        await asyncio.sleep(0)
        same = await post(app, "/route-jobs", never, client="2001:db8:0:1:ffff::9")
        assert same.status == 429
        release.set()
        await asyncio.gather(*holding)
        assert len(limits.reading) == 0

    asyncio.run(scene())


def test_all_the_web_reads_so_many_bodies_at_once_and_no_more() -> None:
    async def scene() -> None:
        limits = WebLimits(Clock(), work=1, bodies=3, bodies_a_client=2)
        app, behind = web_app(limits)
        release = asyncio.Event()

        async def slow() -> dict[str, Any]:
            await release.wait()
            return {"type": "http.request", "body": b"{}", "more_body": False}

        holding = [
            asyncio.create_task(
                post(app, "/stroke-matches", slow, client=f"203.0.113.{address}")
            )
            for address in (1, 1, 2)
        ]
        await asyncio.sleep(0)
        assert len(limits.reading) == 3
        # N2: a 429 to try again in a moment, not the 503 that elsewhere
        # says «this is off here».
        for _ in range(5):
            full = await post(app, "/route-jobs", never, client="203.0.113.3")
            assert (full.status, full.headers["retry-after"]) == (429, "2")
            assert full.headers["access-control-allow-origin"] == WEB_ORIGIN
        # Sent away unread, and counted for nothing: not a place of the
        # web's work, not a room among the readers.
        assert len(limits.reading) == 3
        release.set()
        await asyncio.gather(*holding)
        assert len(limits.reading) == 0
        assert len(behind.bodies) == 3
        # N1b: a full room is nothing the client did. Its own minute (one
        # job a minute, here) was given back each of the five times.
        assert (
            await post(app, "/route-jobs", pieces(b"{}"), client="203.0.113.3")
        ).status == 202
        # And then it is spent, as ever.
        spent = await post(app, "/route-jobs", pieces(b"{}"), client="203.0.113.3")
        assert spent.status == 429

    asyncio.run(scene())


def test_too_many_bodies_of_its_own_do_cost_a_client_its_minute() -> None:
    async def scene() -> None:
        limits = WebLimits(Clock(), work=3, bodies_a_client=1)
        app, _ = web_app(limits)
        release = asyncio.Event()

        async def slow() -> dict[str, Any]:
            await release.wait()
            return {"type": "http.request", "body": b"{}", "more_body": False}

        holding = asyncio.create_task(post(app, "/route-jobs", slow))
        await asyncio.sleep(0)
        # Its second and third at once: sent away, and counted as its own.
        assert (await post(app, "/route-jobs", never)).status == 429
        assert (await post(app, "/route-jobs", never)).status == 429
        release.set()
        assert (await holding).status == 202
        assert len(limits.reading) == 0
        # Three a minute, three asked: the next is its own minute's 429,
        # with the minute's wait and not the room's two seconds.
        stopped = await post(app, "/route-jobs", pieces(b"{}"))
        assert (stopped.status, stopped.headers["retry-after"]) == (429, "60")

    asyncio.run(scene())


def test_the_large_bodies_have_a_small_room_of_their_own() -> None:
    # F2 and G1: what declares more than 1 MB is read where the strokes
    # cannot fill the room, ten at once and not sixty, one for each client.
    async def scene() -> None:
        limits = WebLimits(
            Clock(),
            work=50,
            strokes=50,
            bodies=2,
            bodies_a_client=2,
            large_bodies=2,
        )
        app, _ = web_app(limits)
        release = asyncio.Event()

        async def slow() -> dict[str, Any]:
            await release.wait()
            return {"type": "http.request", "body": b"{}", "more_body": False}

        def held(path: str, address: int, declared: int | None) -> asyncio.Task[Sent]:
            headers = (
                WEB if declared is None else {**WEB, "Content-Length": str(declared)}
            )
            return asyncio.create_task(
                post(app, path, slow, client=f"203.0.113.{address}", headers=headers)
            )

        # The strokes fill their room: everybody's small bodies wait.
        strokes = [held("/stroke-matches", 1, None), held("/stroke-matches", 1, 900)]
        await asyncio.sleep(0)
        assert (len(limits.reading), len(limits.reading_large)) == (2, 0)
        assert (
            await post(app, "/route-jobs", never, client="203.0.113.2")
        ).status == 429
        # The points of a short route are a small body: the same room, full.
        short = await post(
            app,
            "/route-directions",
            never,
            client="203.0.113.2",
            headers={**WEB, "Content-Length": "100000"},
        )
        assert short.status == 429
        assert len(limits.reading_large) == 0
        # A photo, and the points of a long route, go to the other room.
        large = [
            held("/image-outlines", 2, 4_000_000),
            held("/route-directions", 3, 2_000_000),
        ]
        await asyncio.sleep(0)
        assert (len(limits.reading), len(limits.reading_large)) == (2, 2)
        # That one is full now.
        full = await post(
            app,
            "/image-outlines",
            never,
            client="203.0.113.4",
            headers={**WEB, "Content-Length": "4000000"},
        )
        assert (full.status, full.headers["retry-after"]) == (429, "2")
        release.set()
        done = await asyncio.gather(*strokes, *large)
        assert [sent.status for sent in done] == [202] * 4
        assert (len(limits.reading), len(limits.reading_large)) == (0, 0)

    asyncio.run(scene())


def test_a_client_has_one_place_among_the_large_bodies() -> None:
    # G1c: a person sends one photo at a time.
    async def scene() -> None:
        limits = WebLimits(Clock(), work=50)
        app, _ = web_app(limits)
        release = asyncio.Event()

        async def slow() -> dict[str, Any]:
            await release.wait()
            return {"type": "http.request", "body": b"{}", "more_body": False}

        photo = {**WEB, "Content-Length": "4000000"}
        first = asyncio.create_task(post(app, "/image-outlines", slow, headers=photo))
        await asyncio.sleep(0)
        second = await post(app, "/image-outlines", never, headers=photo)
        assert (second.status, second.headers["retry-after"]) == (429, "2")
        # Its small bodies are not held up by its photo, nor anybody else's.
        assert (await post(app, "/route-jobs", pieces(b"{}"))).status == 202
        other = asyncio.create_task(
            post(app, "/image-outlines", slow, client="203.0.113.9", headers=photo)
        )
        await asyncio.sleep(0)
        assert len(limits.reading_large) == 2
        release.set()
        assert [(await first).status, (await other).status] == [202, 202]
        assert len(limits.reading_large) == 0

    asyncio.run(scene())


def test_a_large_body_declared_and_never_sent_is_cut_as_any_silence() -> None:
    # G1b: «Content-Length: 16000000» and not a byte. The header earns no
    # time: cut after the short wait, and its place is free again.
    async def scene() -> None:
        limits = WebLimits(Clock(), work=50, large_bodies=1)
        behind = Behind()
        app = WebSession(behind, WebAccess(key=WEB_KEY), limits, NEVER_COMES_S, COMES_S)
        photo = {**WEB, "Content-Length": str(MAX_BODY_BYTES)}
        mute = await post(app, "/image-outlines", never, headers=photo)
        assert mute.status == 408
        assert len(limits.reading_large) == 0
        # The one place of the room is there for who does send a photo
        # (with a wide wait: this one must come).
        app.body_wait_s = COMES_S
        real = await post(
            app,
            "/image-outlines",
            pieces(b"x" * 1000),
            client="203.0.113.5",
            headers=photo,
        )
        assert real.status == 202

    asyncio.run(scene())


def test_a_photo_on_a_slow_line_is_waited_for_as_long_as_its_bytes_come() -> None:
    # F1 with G1b, through the middleware: a body that takes longer than
    # the short wait. With bytes coming at more than the least speed it is
    # waited for; trickling a few bytes at a time, it is not.
    async def scene() -> None:
        def slowly(part: bytes, parts: int, pause_s: float) -> Any:
            left = [parts]

            async def receive() -> dict[str, Any]:
                if left[0] == 0:
                    await asyncio.Event().wait()
                if left[0] < parts:
                    await asyncio.sleep(pause_s)
                left[0] -= 1
                return {"type": "http.request", "body": part, "more_body": left[0] > 0}

            return receive

        behind = Behind()
        least = 0.2
        app = WebSession(
            behind, WebAccess(key=WEB_KEY), WebLimits(Clock()), least, COMES_S
        )
        # Ten parts of 500 KB, a pause before each but the first: the pauses
        # alone outlast the short wait, and each part earns ten more seconds.
        part = b"x" * 500_000
        photo = {**WEB, "Content-Length": str(10 * len(part))}
        steady = await post(
            app, "/image-outlines", slowly(part, 10, least / 5), headers=photo
        )
        assert steady.status == 202
        assert behind.bodies == [part * 10]
        # The same pauses with ten bytes at a time: nothing earned.
        trickle = await post(
            app,
            "/image-outlines",
            slowly(b"x" * 10, 10, least / 5),
            client="203.0.113.6",
            headers=photo,
        )
        assert trickle.status == 408
        assert len(behind.bodies) == 1

    asyncio.run(scene())


def test_a_body_that_comes_in_part_and_then_stops_is_too_late() -> None:
    # N3: some of it, then silence. As one that never came.
    async def scene() -> None:
        limits = WebLimits(Clock(), work=50, web_work=1)
        app, behind = web_app(limits, NEVER_COMES_S)
        left = [
            {"type": "http.request", "body": b'{"shape": ', "more_body": True},
            {"type": "http.request", "body": b'"he', "more_body": True},
        ]

        async def stalls() -> dict[str, Any]:
            if not left:
                await asyncio.Event().wait()
            return left.pop(0)

        sent = await post(app, "/route-jobs", stalls)
        assert sent.status == 408
        assert left == []
        assert behind.bodies == []
        assert (len(limits.reading), len(limits.reading_large)) == (0, 0)
        # Nothing of the web's one place was taken.
        app.body_wait_s = COMES_S
        assert (await post(app, "/route-jobs", pieces(b"{}"))).status == 202

    asyncio.run(scene())


def test_the_room_is_free_again_whatever_became_of_the_body() -> None:
    async def scene() -> None:
        limits = WebLimits(Clock(), work=50, bodies_a_client=1)
        app, _ = web_app(limits, NEVER_COMES_S)

        async def broken() -> dict[str, Any]:
            raise RuntimeError("the connection broke")

        with pytest.raises(RuntimeError):
            await post(app, "/route-jobs", broken)
        assert len(limits.reading) == 0
        # Too late, then cancelled half-way, then gone: the one room of
        # this client is free each time.
        assert (await post(app, "/route-jobs", never)).status == 408
        cancelled = asyncio.create_task(post(app, "/route-jobs", never))
        await asyncio.sleep(0)
        cancelled.cancel()
        with pytest.raises(asyncio.CancelledError):
            await cancelled
        assert len(limits.reading) == 0
        app.body_wait_s = COMES_S
        assert (await post(app, "/route-jobs", pieces(b"{}"))).status == 202

    asyncio.run(scene())


def test_what_the_api_refuses_after_its_body_is_still_given_back() -> None:
    # S2 with R1: the body arrives, the place is counted, the API says 422.
    async def scene() -> None:
        limits = WebLimits(Clock(), work=50, web_work=1)
        app, _ = web_app(limits, status=422)
        for _ in range(5):
            assert (await post(app, "/route-jobs", pieces(b"{}"))).status == 422
        taken, _ = web_app(limits, status=202)
        assert (await post(taken, "/route-jobs", pieces(b"{}"))).status == 202
        assert (await post(taken, "/route-jobs", pieces(b"{}"))).status == 429

    asyncio.run(scene())


def test_a_themed_route_stopped_by_the_webs_work_still_spends_no_search() -> None:
    # X2 with R1: the web's work is counted before the day of the searches.
    async def scene() -> None:
        limits = WebLimits(Clock(), web_work=1, searches_a_client_a_day=1)
        app, _ = web_app(limits)
        assert (await post(app, "/route-jobs", pieces(b"{}"))).status == 202
        stopped = await post(app, "/themed-route-jobs", pieces(b"{}"), client="b")
        assert stopped.status == 429
        assert len(limits.client_searches_a_day) == 0

    asyncio.run(scene())


def test_only_work_and_strokes_have_their_body_read_here() -> None:
    # Everything else of the web, and every request of a phone, is handed
    # the server's own `receive`, untouched.
    async def scene() -> None:
        tight = WebLimits(
            Clock(),
            bodies=0,
            bodies_a_client=0,
            large_bodies=0,
            large_bodies_a_client=0,
        )
        app, behind = web_app(tight, NEVER_COMES_S)
        for path in ("/session", "/gpx", "/signals", "/route-jobs/abc", "/accounts"):
            own = pieces(b"{}")
            before = len(behind.receives)
            sent = await post(app, path, own)
            assert sent.status == 202, path
            assert behind.receives[before] is own, path
        # A phone's work: no wait, no room asked, its body left to the API.
        phone = pieces(b'{"a": 1}')
        before = len(behind.receives)
        sent = await post(app, "/route-jobs", phone, headers=PHONE)
        assert sent.status == 202
        assert behind.receives[before] is phone
        assert behind.bodies[-1] == b'{"a": 1}'
        # And a phone whose body never comes is the API's to wait for, as
        # ever: nothing here answers in its place.
        waiting = asyncio.create_task(post(app, "/route-jobs", never, headers=PHONE))
        await asyncio.sleep(NEVER_COMES_S * 3)
        assert not waiting.done()
        waiting.cancel()
        with pytest.raises(asyncio.CancelledError):
            await waiting

    asyncio.run(scene())


def test_the_two_steps_together_are_the_refusal_of_before() -> None:
    limits = WebLimits(Clock(), work=1, web_work=1)
    assert limits.body_first("POST", "/route-jobs")
    assert limits.body_first("POST", "/Stroke-Matches/")
    for method, path in (
        ("GET", "/route-jobs"),
        ("POST", "/session"),
        ("GET", "/places"),
        ("POST", "/gpx"),
        ("POST", "/way-back"),
    ):
        assert not limits.body_first(method, path), path
    # The door spends the client's minute and nothing of the web's.
    assert limits.at_the_door("POST", "/route-jobs", "a") is None
    assert limits.at_the_door("POST", "/route-jobs", "a") is not None
    assert not limits.web_work.full("web")
    assert limits.admitted("POST", "/route-jobs", "a") is None
    assert limits.web_work.full("web")
    assert limits.admitted("POST", "/route-jobs", "b") is not None
    # What the web is refused stays refused at the door, unread.
    refused = limits.at_the_door("POST", "/way-back", "c")
    assert refused is not None and refused.status_code == 404
