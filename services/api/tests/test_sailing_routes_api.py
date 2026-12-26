"""Sailing routes in the API (TASK-533 part G2b, ADR-0428 and ADR-0448): a
`sailing` request is drawn by the engine on the water of the API's cache,
2-10 nautical miles, up to 5 at sea, a shape of the catalogue only; that
water is read from the files only, never downloaded; past 5 NM at sea it is
shape_not_drawable with the reason `sea_distance`. A route under sail is
kept as a favorite (migration 0119) and proposed as a group run, but an app
that does not say `sail_routes` in X-MuW-Reads (OTA 39-43, 1.2.2) is never
sent one: it knows sailing only as recorded without a shape.

No network: the water is the engine's hand-built fixtures, written in a
cache folder as part G2c's files will be; a download fails the test.
"""

from __future__ import annotations

import importlib.util
import json
import re
import shutil
import time
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine import water
from route_engine.geo import LatLon, local_to_latlon
from route_engine.models import InvalidRequestError, RouteRequest, check_outline_drawn
from route_engine.sail_water import NM_M, SAIL_BAND
from route_engine.sailing import SEA_DISTANCE_M, sail_bbox
from route_engine.walking import API_ACTIVITIES, API_DISTANCE_LIMITS_M
from route_engine.water import FileWaterSource, OverpassWaterSource
from test_drawings import (
    KEY,
    OTHER_KEY,
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    drawn,
    saved,
    signed_up,
    wall,  # noqa: F401
)
from test_favorites import request as favorite_request
from test_group_runs import asked
from test_sport_registry_api import in_the_contract
from test_way_back_api import _post as post_way_back
from test_way_back_api import _Town, request_body

from shaperoute_api.activity_graphs import ActivityGraphs, water_for
from shaperoute_api.app import create_app
from shaperoute_api.db import Database, migrations
from shaperoute_api.errors import suggested_distance
from shaperoute_api.graphs import MapDataUnavailableError
from shaperoute_api.paddling import ServerWater
from shaperoute_api.reads import (
    EVERYTHING,
    KINDS,
    OLD_APP,
    READS_HEADER,
    SAIL_ROUTES,
    reads_from,
)
from shaperoute_api.sailing import NO_SAIL_WATER, FilesOnlyWater
from shaperoute_api.way_back import ON_THE_WATER

REPO = Path(__file__).resolve().parents[3]
CONTRACT = REPO / "packages/shared-types/fixtures"
WATER_FIXTURES = REPO / "services/route-engine/tests/fixtures"
COAST = WATER_FIXTURES / "water_coast.json"
LAKE = WATER_FIXTURES / "water_lake.json"
MIGRATION = "0119_sailing_routes.sql"
SAILING = "sailing"
TWO_NM = 3_704
TEN_NM = 18_520
Headers = dict[str, str]


def _builder() -> ModuleType:
    spec = importlib.util.spec_from_file_location(
        "make_water_fixtures", WATER_FIXTURES / "make_water_fixtures.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


BUILD = _builder()
COAST_START = local_to_latlon(BUILD.COAST_ORIGIN, 100.0, 80.0)
LAKE_START = local_to_latlon(BUILD.LAKE_ORIGIN, -700.0, 0.0)
THIS_APP = json.loads((CONTRACT / "reads.json").read_text("utf-8"))["this_app"]


def _load(name: str) -> Any:
    return json.loads((CONTRACT / name).read_text(encoding="utf-8"))


def body(
    start: LatLon = COAST_START, distance_m: int = TWO_NM, shape: str = "heart"
) -> dict[str, Any]:
    return {
        "start": list(start),
        "shape": shape,
        "distance_m": distance_m,
        "activity": SAILING,
    }


def cached(cache: Path, fixture: Path, start: LatLon = COAST_START) -> Path:
    """The fixture's water in `cache`/water/, as part G2c's file of the area
    of a sail from `start` will be: one box for every distance."""
    request = RouteRequest(
        start=start, distance_m=TEN_NM, shape="heart", activity=SAILING
    )
    bbox = sail_bbox(request, SAIL_BAND)
    elements = FileWaterSource(fixture).elements(bbox)
    water.write_water(OverpassWaterSource(cache).path(bbox), bbox, elements)
    return cache


def api(cache: Path) -> TestClient:
    return TestClient(create_app(ActivityGraphs.from_cache(cache)))


@pytest.fixture(autouse=True)
def _no_download(monkeypatch: pytest.MonkeyPatch) -> None:
    def refused(query: str) -> dict[str, Any]:
        raise AssertionError("downloaded")

    monkeypatch.setattr(water, "overpass", refused)


def finished(app: TestClient, job_id: str, seconds: float = 60.0) -> dict[str, Any]:
    deadline = time.monotonic() + seconds
    statuses: list[str] = []
    while True:
        answer: dict[str, Any] = app.get(f"/route-jobs/{job_id}").json()
        statuses.append(answer["status"])
        if answer["status"] in ("done", "failed"):
            # Never a download: the files only.
            assert "downloading_map" not in statuses
            return answer
        assert time.monotonic() < deadline, answer
        time.sleep(0.02)


# --- the contract ------------------------------------------------------------------


def test_sailing_is_drawn_by_the_api_2_to_10_nautical_miles() -> None:
    assert SAILING in API_ACTIVITIES
    assert API_DISTANCE_LIMITS_M[SAILING] == (2 * NM_M, 10 * NM_M)
    # The app plans it with part G3: its contract keeps it recorded only.
    assert SAILING not in _load("contract.json")["activities"]
    assert SAILING in _load("run-activities.json")["record_activities"]


def test_the_contract_request_is_one_the_api_reads(tmp_path: Path) -> None:
    fixture = _load("route-request-sailing.json")
    assert fixture["activity"] == SAILING
    request = RouteRequest(
        start=tuple(fixture["start"]),
        distance_m=fixture["distance_m"],
        shape=fixture["shape"],
        activity=SAILING,
    )
    assert request.distance_m == SEA_DISTANCE_M
    # On the Garda, where this test keeps no water: the files only.
    answer = api(tmp_path).post("/routes", json=fixture)
    assert answer.status_code == 503, answer.text
    assert answer.json()["error"]["code"] == "map_data_unavailable"


def test_sail_routes_is_the_last_kind_and_not_this_app_s() -> None:
    assert KINDS[-1] == SAIL_ROUTES == "sail_routes"
    assert in_the_contract(KINDS) == _load("reads.json")["kinds"]
    assert SAIL_ROUTES not in THIS_APP.split(",")
    assert EVERYTHING.sail_routes and not OLD_APP.sail_routes
    assert not reads_from([THIS_APP]).sail_routes
    assert reads_from([f"{THIS_APP},{SAIL_ROUTES}"]).sail_routes


# --- drawn on the files of the water -----------------------------------------------


def test_a_sailing_route_is_drawn_on_the_files_of_the_water(tmp_path: Path) -> None:
    client = api(cached(tmp_path, COAST))  # noqa: F811
    answer = client.post("/routes", json=body())
    assert answer.status_code == 200, answer.text
    result = answer.json()
    assert result["points"][0] == result["points"][-1]
    assert abs(result["distance_m"] - TWO_NM) <= 0.1 * TWO_NM
    # No directions on the water, and the same request the same route.
    assert not result.get("directions")
    assert client.post("/routes", json=body()).json()["points"] == result["points"]


def test_a_sailing_job_never_downloads(tmp_path: Path) -> None:
    client = api(cached(tmp_path, LAKE, LAKE_START))  # noqa: F811
    job = client.post("/route-jobs", json=body(LAKE_START, shape="star"))
    assert job.status_code in (200, 202), job.text
    assert finished(client, job.json()["job_id"])["status"] == "done"


def test_without_its_file_it_is_map_data_unavailable_never_overpass(
    tmp_path: Path,
) -> None:
    # The canoe's water downloads; a sail's never: the autouse fixture fails
    # any call to Overpass.
    client = api(tmp_path)  # noqa: F811
    answer = client.post("/routes", json=body())
    assert answer.status_code == 503, answer.text
    error = answer.json()["error"]
    assert error["code"] == "map_data_unavailable"
    assert error["message"] == NO_SAIL_WATER
    job = finished(client, client.post("/route-jobs", json=body()).json()["job_id"])
    assert job["status"] == "failed"
    assert job["error"]["code"] == "map_data_unavailable"
    assert not list(tmp_path.glob("water/*.json"))


def test_files_only_water_reads_what_its_files_cover(tmp_path: Path) -> None:
    server = ServerWater(cached(tmp_path, COAST))
    only = FilesOnlyWater(server)
    request = RouteRequest(
        start=COAST_START, distance_m=TWO_NM, shape="heart", activity=SAILING
    )
    bbox = sail_bbox(request, SAIL_BAND)
    assert only.elements(bbox) == server.elements(bbox)
    assert not only.needs_download(bbox)
    far = (bbox[0] + 1.0, bbox[1], bbox[2] + 1.0, bbox[3])
    with pytest.raises(MapDataUnavailableError, match="No water for sailing"):
        only.elements(far)


def test_water_for_a_sail_is_files_only_and_the_canoe_s_as_before(
    tmp_path: Path,
) -> None:
    graphs = ActivityGraphs.from_cache(tmp_path)
    assert isinstance(water_for(graphs, SAILING), FilesOnlyWater)
    assert isinstance(water_for(graphs, "paddling"), ServerWater)


# --- the sea and the distance ------------------------------------------------------


def test_past_5_nm_at_sea_is_the_contract_error(tmp_path: Path) -> None:
    answer = api(cached(tmp_path, COAST)).post("/routes", json=body(distance_m=TEN_NM))
    assert answer.status_code == 422, answer.text
    assert answer.json() == _load("api-error-sea-distance.json")


@pytest.mark.parametrize("distance", [TWO_NM - 1, TEN_NM + 1])
def test_sailing_is_2_to_10_nm(tmp_path: Path, distance: int) -> None:
    answer = api(cached(tmp_path, COAST)).post(
        "/routes", json=body(distance_m=distance)
    )
    assert answer.status_code == 422, answer.text
    assert answer.json()["error"]["code"] == "invalid_request"


def test_the_distance_suggested_under_sail_is_a_whole_mile() -> None:
    assert suggested_distance(SEA_DISTANCE_M, SAILING) == 9_260
    assert suggested_distance(5_000.0, SAILING) == TWO_NM
    assert suggested_distance(3_000.0, SAILING) is None
    assert suggested_distance(30_000.0, SAILING) == TEN_NM
    # The canoe's, by the half km as before.
    assert suggested_distance(4_700.0, "paddling") == 4_500


def test_a_word_under_sail_is_refused(tmp_path: Path) -> None:
    answer = api(cached(tmp_path, COAST)).post(
        "/routes", json={**body(), "shape": "word", "word": "HI"}
    )
    assert answer.status_code == 422, answer.text


def test_an_image_under_sail_is_refused() -> None:
    # A drawing is a swim's only on the water (TASK-323): images.ImageRequest
    # asks the engine, as for the canoe's outlines on land.
    with pytest.raises(InvalidRequestError):
        check_outline_drawn(SAILING, "an image")


def test_there_is_no_way_back_under_sail() -> None:
    response = post_way_back(_Town(), {**request_body(), "activity": SAILING})
    assert response.status_code == 422, response.text
    assert response.json()["error"]["message"] == ON_THE_WATER


# --- the old apps ------------------------------------------------------------------


def _reading(headers: Headers, kinds: str) -> Headers:
    return {**headers, READS_HEADER: kinds}


def _sail_favorite() -> dict[str, Any]:
    return favorite_request(activity=SAILING, distance_m=5_556, route_m=5_600)


def test_a_sail_favorite_only_for_an_app_that_reads_sail_routes(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept = client.put(
        "/me/favorites/e8b3a2c41d0f5967", json=_sail_favorite(), headers=me
    )
    assert kept.status_code in (200, 201), kept.text

    def listed(headers: Headers) -> list[str]:
        answer = client.get("/me/favorites", headers=headers)
        assert answer.status_code == 200, answer.text
        return [one["activity"] for one in answer.json()["favorites"]]

    # Before the header, OTA 39-43, and the app of today until part G3.
    assert listed(me) == []
    assert listed(_reading(me, THIS_APP)) == []
    assert listed(_reading(me, f"{THIS_APP},{SAIL_ROUTES}")) == [SAILING]


def test_a_sail_group_run_only_for_an_app_that_reads_sail_routes(
    client: TestClient, wall: WallClock  # noqa: F811
) -> None:
    me = signed_up(client)
    made = client.post(
        "/group-runs",
        json=asked(at=wall.t, activity=SAILING, distance_m=5_556, route_m=5_600),
        headers=me,
    )
    assert made.status_code == 201, made.text
    group_run_id = made.json()["id"]

    def row(headers: Headers) -> list[str]:
        answer = client.get("/group-runs", headers=headers)
        assert answer.status_code == 200, answer.text
        return [one["activity"] for one in answer.json()["group_runs"]]

    assert row(me) == []
    assert row(_reading(me, THIS_APP)) == []
    newer = _reading(me, f"{THIS_APP},{SAIL_ROUTES}")
    assert row(newer) == [SAILING]
    opened = client.get(f"/group-runs/{group_run_id}", headers=_reading(me, THIS_APP))
    assert opened.status_code == 404, opened.text
    again = client.get(f"/group-runs/{group_run_id}", headers=newer)
    assert again.status_code == 200, again.text


def test_the_sql_hides_a_route_under_sail_and_keeps_an_outing(
    database: Database,  # noqa: F811
) -> None:
    rows = (
        "(VALUES ('sailing', TRUE), ('sailing', FALSE), ('running', TRUE),"
        " ('paddling', TRUE)) AS g(activity, routed)"
    )

    def kept(kinds: str) -> list[tuple[str, bool]]:
        where = reads_from([kinds]).routes_sql("g.activity", "g.routed")
        with database.connect() as conn:
            return [
                (row["activity"], row["routed"])
                for row in conn.execute(
                    f"SELECT g.activity, g.routed FROM {rows}"
                    f" WHERE {where} ORDER BY 1, 2"
                )
            ]

    # An app before sailing: none of it. Today's: the outing without a line.
    assert kept("") == [("paddling", True), ("running", True)]
    assert kept(THIS_APP) == [
        ("paddling", True),
        ("running", True),
        ("sailing", False),
    ]
    assert kept(f"{THIS_APP},{SAIL_ROUTES}") == [
        ("paddling", True),
        ("running", True),
        ("sailing", False),
        ("sailing", True),
    ]


def test_a_sail_outing_on_a_route_is_posted_only_for_sail_routes(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    # Recorded without a shape, as since part B: posted as before.
    saved(client, me, KEY, activity=SAILING, points=None, similarity=None)
    recorded = str(drawn(client, me, KEY)["id"])
    # On its route, as part G3 will save it.
    saved(client, me, OTHER_KEY, activity=SAILING)
    routed = str(drawn(client, me, OTHER_KEY)["id"])

    def my_drawings(kinds: str) -> set[str]:
        answer = client.get("/me/drawings", headers=_reading(me, kinds))
        assert answer.status_code == 200, answer.text
        return {str(one["id"]) for one in answer.json()["drawings"]}

    assert my_drawings(THIS_APP) == {recorded}
    assert my_drawings(f"{THIS_APP},{SAIL_ROUTES}") == {recorded, routed}


# --- the migration -----------------------------------------------------------------


def _check(db: Database, name: str) -> list[str]:
    with db.connect() as conn:
        row = conn.execute(
            "SELECT pg_get_constraintdef(oid) AS check FROM pg_constraint"
            " WHERE conname = %s",
            (name,),
        ).fetchone()
    assert row is not None, name
    return re.findall(r"'([a-z_]+)'", str(row["check"]))


def test_the_migration_lets_a_sail_favorite_in_and_keeps_the_rest(
    tmp_path: Path, database_url: str
) -> None:
    ours = [path for path in migrations() if path.name == MIGRATION]
    assert len(ours) == 1
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, tmp_path / path.name)
    database = Database(database_url)  # noqa: F811
    database.migrate(tmp_path)
    names = ("favorites_activity_check", "runs_activity_check")
    names += ("group_runs_activity_check",)
    before = {name: _check(database, name) for name in names}
    assert SAILING not in before["favorites_activity_check"]
    # Runs and group runs take it since 0095.
    assert SAILING in before["runs_activity_check"]
    assert SAILING in before["group_runs_activity_check"]
    shutil.copy(ours[0], tmp_path / MIGRATION)
    assert database.migrate(tmp_path) == [MIGRATION.removesuffix(".sql")]
    assert database.migrate(tmp_path) == []
    after = {name: _check(database, name) for name in names}
    assert after == {
        **before,
        "favorites_activity_check": [*before["favorites_activity_check"], SAILING],
    }
