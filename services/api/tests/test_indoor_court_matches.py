"""A match indoors of basketball, tennis or padel (TASK-552 part D1b,
ADR-0436), in a real PostgreSQL: a run saved without a track by
PUT /me/indoor-court-matches/{key}, its match kept on it by
PUT /me/court-matches/{key}. The apps of today say `indoor` and these sports
but know a match indoors of football and five-a-side only: without
`indoor_court` they never receive one, in no list. Football and five-a-side
answer as before (test_indoor_matches.py, untouched)."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    KEY,
    WallClock,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    drawn,
    other,
    public_id,
    saved,
    signed_up,
    wall,  # noqa: F401
)

from shaperoute_api.court_matches import COURT_SPORTS
from shaperoute_api.db import Database
from shaperoute_api.indoor_matches import (
    INDOOR_COURT_SPORTS,
    INDOOR_SPORTS,
    IndoorCourtMatchRequestBody,
    IndoorMatchRequestBody,
)
from shaperoute_api.reads import (
    EVERYTHING,
    INDOOR,
    INDOOR_ACTIVITIES,
    INDOOR_COURT,
    INDOOR_COURT_ACTIVITIES,
    KINDS,
    READS_HEADER,
    reads_from,
)

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
COURT_KEY = "5e4d3c2b1a0f9e8d"
FOOTBALL_KEY = "4d3c2b1a0f9e8d7c"
KEYS_FREE = "6f5e4d3c2b1a0f9e"
SEASON = {"from": "2026-08-01", "to": "2027-07-31"}
# The app (fixtures/reads.json) says `indoor_court` since TASK-552 part K.
_THIS_APP = json.loads((FIXTURES / "reads.json").read_text(encoding="utf-8"))[
    "this_app"
]
# An app of before part K: its sports, `trackless` and `indoor`, without
# `indoor_court`.
TODAY = ",".join(k for k in _THIS_APP.split(",") if k != INDOOR_COURT)
# An app that shows a match indoors of the three sports: this app.
LATER = _THIS_APP
Headers = dict[str, str]


def court(**changes: Any) -> dict[str, Any]:
    path = FIXTURES / "indoor-court-match-request.json"
    return {**json.loads(path.read_text(encoding="utf-8")), **changes}


def football(**changes: Any) -> dict[str, Any]:
    path = FIXTURES / "indoor-match.json"
    return {**json.loads(path.read_text(encoding="utf-8")), **changes}


def its_match(**changes: Any) -> dict[str, Any]:
    path = FIXTURES / "court-match-request-basketball.json"
    return {**json.loads(path.read_text(encoding="utf-8")), **changes}


def reading(headers: Headers, kinds: str) -> Headers:
    return {**headers, READS_HEADER: kinds}


@pytest.fixture(autouse=True)
def after_the_match(wall: WallClock) -> None:  # noqa: F811
    # The example match is of the evening of 2026-12-04.
    wall.t = datetime(2026, 12, 4, 21, 0, tzinfo=UTC)


def kept(
    app: TestClient, headers: Headers, key: str = COURT_KEY, **changes: Any
) -> Any:
    answer = app.put(
        f"/me/indoor-court-matches/{key}", json=court(**changes), headers=headers
    )
    assert answer.status_code == 201, answer.text
    return answer.json()


# --- The contract, without a database ---


def test_the_sports_are_the_court_sports_and_need_indoor_court() -> None:
    assert INDOOR_COURT_SPORTS == COURT_SPORTS == INDOOR_COURT_ACTIVITIES
    assert set(INDOOR_COURT_ACTIVITIES) <= set(INDOOR_ACTIVITIES)
    assert not set(INDOOR_SPORTS) & set(INDOOR_COURT_SPORTS)
    assert KINDS.index(INDOOR_COURT) == KINDS.index(INDOOR) + 1
    assert EVERYTHING.indoor_court


def test_the_example_is_a_request_of_its_own() -> None:
    body = IndoorCourtMatchRequestBody.model_validate(court())
    assert (body.activity, body.duration_s(), body.distance_m) == (
        "basketball",
        4_200,
        4_200,
    )
    for sport in INDOOR_COURT_SPORTS:
        IndoorCourtMatchRequestBody.model_validate(court(activity=sport))
        # The body of football and five-a-side takes none of them, as before.
        with pytest.raises(ValueError):
            IndoorMatchRequestBody.model_validate(court(activity=sport))
    for sport in (*INDOOR_SPORTS, "golf", "running"):
        with pytest.raises(ValueError):
            IndoorCourtMatchRequestBody.model_validate(court(activity=sport))


@pytest.mark.parametrize("sport", INDOOR_COURT_ACTIVITIES)
def test_an_app_of_today_never_shows_one(sport: str) -> None:
    today = reads_from([TODAY])
    assert today.indoor and not today.indoor_court
    assert today.shows(sport)
    assert not today.shows(sport, tracked=False)
    # Football indoors as before.
    assert today.shows("football", tracked=False)
    later = reads_from([LATER])
    assert later.shows(sport, tracked=False)
    # `indoor_court` without `indoor` shows none.
    assert not reads_from([f"{sport},trackless,{INDOOR_COURT}"]).shows(
        sport, tracked=False
    )


def test_the_sql_of_today_leaves_out_the_three_without_a_track() -> None:
    # `indoor_run` (TASK-672 part S2) is said here to leave only the three.
    sql = reads_from(["football,basketball,tennis,trackless,indoor,indoor_run"]).sql(
        "r.activity", "r.track IS NOT NULL"
    )
    assert sql == (
        "(r.activity IN ('running', 'cycling', 'paddling', 'football',"
        " 'basketball', 'tennis') AND (r.activity NOT IN ('basketball', 'tennis')"
        " OR r.track IS NOT NULL))"
    )
    assert (
        reads_from(
            ["football,basketball,trackless,indoor,indoor_court,indoor_run"]
        ).sql("r.activity", "r.track IS NOT NULL")
        == "(r.activity IN ('running', 'cycling', 'paddling', 'football',"
        " 'basketball'))"
    )


# --- The database ---


def test_it_is_saved_once_and_given_back(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    first = kept(client, me)
    assert first == {
        "id": COURT_KEY,
        "activity": "basketball",
        "started_at": "2026-12-04T19:00:00Z",
        "duration_s": 4_200,
        "distance_m": 4_200,
        "heart_avg_bpm": 152,
        "heart_max_bpm": 189,
        "heart_shown": True,
    }
    again = client.put(
        f"/me/indoor-court-matches/{COURT_KEY}", json=court(), headers=me
    )
    assert again.status_code == 200
    assert again.json() == first
    got = client.get(f"/me/indoor-court-matches/{COURT_KEY}", headers=me)
    assert got.status_code == 200
    assert got.json() == first
    assert client.get(f"/me/indoor-court-matches/{COURT_KEY}").status_code == 401
    assert (
        client.get(
            f"/me/indoor-court-matches/{COURT_KEY}", headers=other(client)
        ).status_code
        == 404
    )


def test_the_two_endpoints_do_not_see_each_other(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    assert (
        client.put(
            f"/me/indoor-matches/{FOOTBALL_KEY}", json=football(), headers=me
        ).status_code
        == 201
    )
    assert client.get(f"/me/indoor-matches/{COURT_KEY}", headers=me).status_code == 404
    assert (
        client.get(f"/me/indoor-court-matches/{FOOTBALL_KEY}", headers=me).status_code
        == 404
    )
    # The key of one is no match of the other, nor of a run with its track.
    for path, body, key in (
        ("/me/indoor-matches", football(), COURT_KEY),
        ("/me/indoor-court-matches", court(), FOOTBALL_KEY),
    ):
        assert client.put(f"{path}/{key}", json=body, headers=me).status_code == 409
    saved(client, me)
    answer = client.put(f"/me/indoor-court-matches/{KEY}", json=court(), headers=me)
    assert answer.status_code == 409
    wrong = client.put(
        f"/me/indoor-court-matches/{KEYS_FREE}",
        json=court(activity="futsal"),
        headers=me,
    )
    assert wrong.status_code == 422


def test_its_match_is_kept_within_its_seconds(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    late = its_match(
        periods=[*its_match()["periods"][:3], {"from_s": 2820, "to_s": 5_000}]
    )
    answer = client.put(f"/me/court-matches/{COURT_KEY}", json=late, headers=me)
    assert answer.status_code == 422, answer.text
    answer = client.put(f"/me/court-matches/{COURT_KEY}", json=its_match(), headers=me)
    assert answer.status_code == 201, answer.text
    for kinds, rows in ((TODAY, 0), (LATER, 1)):
        listed = client.get(
            "/me/court-matches",
            params={**SEASON, "sport": "basketball"},
            headers=reading(me, kinds),
        )
        assert listed.status_code == 200, listed.text
        assert len(listed.json()["matches"]) == rows


def test_an_app_of_today_never_receives_one(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    me, reader = signed_up(client), other(client)
    saved(client, me)
    kept(client, me)
    drawing_id = str(drawn(client, me, COURT_KEY, activity="basketball")["id"])
    with database.connect() as conn:
        row = conn.execute(
            "SELECT track IS NULL AS lineless FROM runs WHERE key = %s", (COURT_KEY,)
        ).fetchone()
        assert row is not None and row["lineless"]
    mine = public_id(client, me)
    # The reader follows: the Feed has the post for an app that reads it.
    assert client.post(f"/users/{mine}/follow", headers=reader).status_code in (
        200,
        201,
        204,
    )
    # «My activities», the post, the Feed and the profile of an app of
    # before the header and of one of today: the run with its track only.
    for headers in (me, reading(me, TODAY)):
        listed = client.get("/me/activities", headers=headers)
        assert listed.status_code == 200, listed.text
        assert [a["id"] for a in listed.json()["activities"]] == [KEY]
        drawings = client.get("/me/drawings", headers=headers)
        assert drawings.status_code == 200, drawings.text
        assert drawing_id not in json.dumps(drawings.json())
    for headers in (reader, reading(reader, TODAY)):
        assert client.get(f"/drawings/{drawing_id}", headers=headers).status_code == 404
        feed = client.get("/feed", headers=headers)
        assert feed.status_code == 200, feed.text
        assert drawing_id not in {str(p.get("id")) for p in feed.json()["posts"]}
        posts = client.get(f"/users/{mine}/drawings", headers=headers)
        assert posts.status_code == 200, posts.text
        assert drawing_id not in json.dumps(posts.json())
    # An app that reads `indoor_court` has it.
    listed = client.get("/me/activities", headers=reading(me, LATER))
    found = {a["id"]: a for a in listed.json()["activities"]}
    assert set(found) == {KEY, COURT_KEY}
    assert (found[COURT_KEY]["activity"], found[COURT_KEY]["track_preview"]) == (
        "basketball",
        [],
    )
    seen = client.get(f"/drawings/{drawing_id}", headers=reading(reader, LATER))
    assert seen.status_code == 200, seen.text
    assert (seen.json()["activity"], seen.json()["track"]) == ("basketball", [])
    posts = client.get(f"/users/{mine}/drawings", headers=reading(reader, LATER))
    assert drawing_id in json.dumps(posts.json())
    feed = client.get("/feed", headers=reading(reader, LATER))
    assert feed.status_code == 200, feed.text
    assert drawing_id in {str(p.get("id")) for p in feed.json()["posts"]}
    drawings = client.get("/me/drawings", headers=reading(me, LATER))
    assert drawing_id in json.dumps(drawings.json())


def test_deleting_the_run_deletes_it(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    kept(client, me)
    assert client.delete(f"/me/activities/{COURT_KEY}", headers=me).status_code == 204
    assert (
        client.get(f"/me/indoor-court-matches/{COURT_KEY}", headers=me).status_code
        == 404
    )
