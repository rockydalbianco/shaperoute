"""The spots of the sports on the water on GET /water-sport-spots (TASK-533
part E, ADR-0428 clarification E, migration 0109): a box of the map, the
filter by sport, one spot with «Your outings here» counted from the asker's
own outings alone, the attribution in every answer, behind the API key as
every path.

The outings are the 5.1 km of the bests' tests (test_personal_bests.py),
which start where the made-up windsurf spot of the fixture is.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_personal_bests import (
    FAST_HASHER,
    FIXTURES,
    KEYS,
    WallClock,
    database,  # noqa: F401  (the fixture of the bests' tests)
    five_k,
    saved,
    signed_up,
)

from shaperoute_api.access import KEY_HEADER, Access, protect
from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import Database
from shaperoute_api.water_extract import read_osm_xml
from shaperoute_api.water_sport_spots import (
    ATTRIBUTION,
    BOX_TOO_WIDE,
    MAX_BOX_DEG,
    OUTINGS_NEAR_M,
    Spot,
    WaterSportSpotBody,
    WaterSportSpotDetailBody,
    WaterSportSpotsBody,
    save_spots,
)
from shaperoute_api.water_sport_spots_extract import water_sport_spots

SPOTS = Path(__file__).parent / "fixtures/water_sport_spots.osm.xml"
NOW = datetime(2026, 12, 5, 8, 0, tzinfo=UTC)
KEY = "a-long-enough-test-key"
# Around every made-up spot.
EVERYWHERE = {"south": 45.9, "west": 10.9, "north": 46.6, "east": 11.6}
PREFIX = "https://www.openstreetmap.org/"


def _app(database: Database) -> TestClient:  # noqa: F811
    return TestClient(
        create_app(
            FileSource(Path("unused.graphml")),
            accounts=Accounts(database, now=WallClock(), hasher=FAST_HASHER),
            run_places=PlaceNames(None),
        )
    )


@pytest.fixture
def client(database: Database) -> TestClient:  # noqa: F811
    with database.connect() as conn:
        save_spots(conn, water_sport_spots(read_osm_xml(SPOTS)), NOW)
    return _app(database)


def _osm(answer: dict[str, object]) -> list[str]:
    spots = answer["spots"]
    assert isinstance(spots, list)
    return sorted(s["osm_url"].removeprefix(PREFIX) for s in spots)


def _id_of(client: TestClient, osm_url_end: str) -> int:
    spots = client.get("/water-sport-spots", params=EVERYWHERE).json()["spots"]
    return next(int(s["id"]) for s in spots if s["osm_url"].endswith(osm_url_end))


def test_the_spots_of_a_box_with_the_attribution(client: TestClient) -> None:
    answer = client.get("/water-sport-spots", params=EVERYWHERE)
    assert answer.status_code == 200
    body = answer.json()
    assert body["attribution"] == ATTRIBUTION == "© OpenStreetMap contributors"
    assert body["more"] is False
    assert _osm(body) == ["node/1", "node/2", "node/3", "node/4", "way/100"]
    ids = [s["id"] for s in body["spots"]]
    assert ids == sorted(ids)


def test_one_spot_whole(client: TestClient) -> None:
    spots = client.get("/water-sport-spots", params=EVERYWHERE).json()["spots"]
    first = next(s for s in spots if s["osm_url"].endswith("/node/1"))
    assert first == {
        "id": first["id"],
        "kind": "spot",
        "sports": ["sailing", "windsurfing"],
        "lat": 46.0671,
        "lon": 11.1214,
        "name": "Spiaggia Prova",
        "place": "Lago Prova",
        "osm_url": "https://www.openstreetmap.org/node/1",
    }
    assert set(first) == set(WaterSportSpotBody.model_fields)


def test_only_the_box_and_only_one_sport(client: TestClient) -> None:
    small = {"south": 46.05, "west": 11.0, "north": 46.12, "east": 11.2}
    small_body = client.get("/water-sport-spots", params=small).json()
    assert _osm(small_body) == ["node/1", "node/4"]

    def of(sport: str) -> list[str]:
        params = {**EVERYWHERE, "sport": sport}
        return _osm(client.get("/water-sport-spots", params=params).json())

    # The club and the marina are sailing's; the club names windsurfing too.
    assert of("sailing") == ["node/1", "node/4", "way/100"]
    assert of("windsurfing") == ["node/1", "node/4"]
    assert of("kitesurfing") == ["node/2"]
    assert of("surfing") == ["node/3"]
    wrong = {**EVERYWHERE, "sport": "running"}
    assert client.get("/water-sport-spots", params=wrong).status_code == 422


def test_more_when_the_box_has_more_than_the_limit(client: TestClient) -> None:
    params = {**EVERYWHERE, "limit": 2}
    body = client.get("/water-sport-spots", params=params).json()
    assert len(body["spots"]) == 2
    assert body["more"] is True
    whole = client.get("/water-sport-spots", params={**EVERYWHERE, "limit": 5}).json()
    assert whole["more"] is False


def test_a_box_too_wide_or_upside_down_is_refused(client: TestClient) -> None:
    wide = {**EVERYWHERE, "east": EVERYWHERE["west"] + MAX_BOX_DEG + 0.01}
    answer = client.get("/water-sport-spots", params=wide)
    assert answer.status_code == 422
    assert answer.json()["error"]["message"] == BOX_TOO_WIDE
    upside = {**EVERYWHERE, "south": 46.7}
    assert client.get("/water-sport-spots", params=upside).status_code == 422
    missing = {k: v for k, v in EVERYWHERE.items() if k != "east"}
    assert client.get("/water-sport-spots", params=missing).status_code == 422
    exact = {**EVERYWHERE, "east": EVERYWHERE["west"] + MAX_BOX_DEG}
    assert client.get("/water-sport-spots", params=exact).status_code == 200


def test_a_spot_without_a_token_has_no_count(client: TestClient) -> None:
    spot_id = _id_of(client, "/node/1")
    answer = client.get(f"/water-sport-spots/{spot_id}")
    assert answer.status_code == 200
    body = answer.json()
    assert body["spot"]["id"] == spot_id
    assert body["outings_here"] is None
    assert body["attribution"] == ATTRIBUTION


def test_your_outings_here_counts_only_your_own_on_the_water(
    client: TestClient,
) -> None:
    me, other = signed_up(client, 1), signed_up(client, 2)
    beach, kite = _id_of(client, "/node/1"), _id_of(client, "/node/2")

    def here(spot_id: int, headers: dict[str, str]) -> int | None:
        answer = client.get(f"/water-sport-spots/{spot_id}", headers=headers)
        assert answer.status_code == 200, answer.text
        count: int | None = answer.json()["outings_here"]
        return count

    assert here(beach, me) == 0
    # Two outings on the water from the beach, a run from the same place,
    # and someone else's windsurf there: only my two count.
    saved(client, me, KEYS[0], five_k(20, day=0, activity="windsurfing"))
    saved(client, me, KEYS[1], five_k(20, day=1, activity="sailing"))
    saved(client, me, KEYS[2], five_k(300, day=2, activity="running"))
    saved(client, other, KEYS[0], five_k(20, day=0, activity="windsurfing"))
    assert here(beach, me) == 2
    assert here(beach, other) == 1
    # The kite spot is 3.3 km from where they started, beyond OUTINGS_NEAR_M.
    assert OUTINGS_NEAR_M < 3_300
    assert here(kite, me) == 0


def test_a_token_that_is_no_session_is_refused(client: TestClient) -> None:
    spot_id = _id_of(client, "/node/1")
    answer = client.get(
        f"/water-sport-spots/{spot_id}", headers={"Authorization": "Bearer nope"}
    )
    assert answer.status_code == 401


def test_no_spot_404(client: TestClient) -> None:
    assert client.get("/water-sport-spots/999999").status_code == 404
    assert client.get("/water-sport-spots/0").status_code == 422
    assert client.get("/water-sport-spots/nope").status_code == 422


def test_an_empty_database_an_empty_map(database: Database) -> None:  # noqa: F811
    body = _app(database).get("/water-sport-spots", params=EVERYWHERE).json()
    assert body == {"spots": [], "more": False, "attribution": ATTRIBUTION}


def test_the_same_spot_again_keeps_its_id(database: Database) -> None:  # noqa: F811
    spot = Spot("node", 1, "spot", ("surfing",), (46.0, 11.0), name="Old")
    with database.connect() as conn:
        save_spots(conn, [spot], NOW)
        before = conn.execute("SELECT id FROM water_sport_spots").fetchone()
        renamed = Spot("node", 1, "spot", ("surfing",), (46.0, 11.0), name="New")
        save_spots(conn, [renamed], NOW)
        after = conn.execute("SELECT id, name FROM water_sport_spots").fetchall()
    assert before is not None
    assert [(r["id"], r["name"]) for r in after] == [(before["id"], "New")]


def test_the_database_holds_the_four_sports_only(
    database: Database,  # noqa: F811
) -> None:
    import psycopg

    for sports in ((), ("running",)):
        bad = Spot("node", 9, "spot", sports, (46.0, 11.0))  # type: ignore[arg-type]
        with pytest.raises(psycopg.errors.CheckViolation):
            with database.connect() as conn:
                save_spots(conn, [bad], NOW)


def test_the_examples_are_the_bodies() -> None:
    # packages/shared-types/fixtures/water-sport-spots.json and
    # water-sport-spot.json, read by the app (part E2).
    many = json.loads((FIXTURES / "water-sport-spots.json").read_text("utf-8"))
    one = json.loads((FIXTURES / "water-sport-spot.json").read_text("utf-8"))
    assert WaterSportSpotsBody.model_validate(many).model_dump() == many
    assert WaterSportSpotDetailBody.model_validate(one).model_dump() == one


def test_behind_the_api_key_as_every_path(database: Database) -> None:  # noqa: F811
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=Accounts(database, now=WallClock(), hasher=FAST_HASHER),
        run_places=PlaceNames(None),
    )
    protect(app, Access(key=KEY))
    client = TestClient(app)
    box = "/water-sport-spots?south=46&west=11&north=46.1&east=11.1"
    for path in (box, "/water-sport-spots/1"):
        assert client.get(path).status_code == 401, path
    assert client.get(box, headers={KEY_HEADER: KEY}).status_code == 200
