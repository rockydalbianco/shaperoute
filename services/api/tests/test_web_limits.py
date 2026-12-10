"""What the web app's public key opens, and how often (TASK-594 part S2):
less to reach and a limit on everything, for the web's requests alone; the
phones as before."""

from __future__ import annotations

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
from shaperoute_api import nearby_cities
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
    DAY_S,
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
    client_key,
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
