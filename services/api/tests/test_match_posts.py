"""The match of a post (TASK-552 part G1, ADR-0436), in a real PostgreSQL:
GET /drawings/{id}/match gives the score, the teams, the minutes of the
player's goals and, outdoors, the pitch and its heat map to whoever sees the
drawing; a match indoors only to an app that reads it; never the position,
the cards or the assists."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient
from test_personal_bests import (
    KEYS,
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    five_k,
    saved,
    signed_up,
)

from shaperoute_api.match_posts import MatchPostBody, goal_minutes
from shaperoute_api.reads import INDOOR, READS_HEADER

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
INDOOR_KEY = "4d3c2b1a0f9e8d7c"
# The app of part B6b, which reads a match indoors.
INDOOR_APP = json.loads((FIXTURES / "reads.json").read_text(encoding="utf-8"))[
    "this_app"
]
THIS_APP = ",".join(kind for kind in INDOOR_APP.split(",") if kind != INDOOR)
Headers = dict[str, str]


def _load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def reading(headers: Headers, kinds: str = INDOOR_APP) -> Headers:
    return {**headers, READS_HEADER: kinds}


def drawing_of(app: TestClient, headers: Headers, key: str, **fields: Any) -> str:
    body = {"title": "Sunday match", "visibility": "everyone", **fields}
    answer = app.put(f"/me/activities/{key}/drawing", json=body, headers=headers)
    assert answer.status_code == 200, answer.text
    return str(answer.json()["id"])


def outdoors(app: TestClient, headers: Headers, **changes: Any) -> str:
    """A match of 76 minutes and a half on its pitch, published."""
    saved(app, headers, KEYS[0], five_k(90, activity="football"))
    body = {**_load("match.json"), **_load("match-heat.json"), **changes}
    answer = app.put(f"/me/matches/{KEYS[0]}", json=body, headers=headers)
    assert answer.status_code == 201, answer.text
    return drawing_of(app, headers, KEYS[0])


# --- The contract, without a database ---


def test_the_example_is_what_the_endpoint_answers() -> None:
    example = _load("match-post.json")
    assert MatchPostBody.model_validate(example).model_dump(mode="json") == example


def test_the_minutes_are_the_apps() -> None:
    # The example: the first half of 31 minutes, a goal at 23 minutes in it,
    # one added at the end.
    match = _load("match.json")
    assert goal_minutes(match["halves"], match["events"]) == [24, None]
    halves = [{"from_s": 0, "to_s": 1800}, {"from_s": 2100, "to_s": 3900}]
    events = [
        {"kind": "goal", "half": None, "second": None},
        {"kind": "goal", "half": 2, "second": 0},
        {"kind": "assist", "half": 1, "second": 60},
        {"kind": "goal", "half": 1, "second": 59.9},
        {"kind": "goal", "half": 2, "second": 1799},
    ]
    assert goal_minutes(halves, events) == [1, 31, 60, None]
    assert goal_minutes([], []) == []


# --- In the database ---


def test_whoever_sees_the_drawing_sees_its_match(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client, 1), signed_up(client, 2)
    drawing_id = outdoors(client, me)
    for headers in (reading(me), reading(reader)):
        answer = client.get(f"/drawings/{drawing_id}/match", headers=headers)
        assert answer.status_code == 200, answer.text
        got = answer.json()
        assert (got["activity"], got["indoor"], got["format"]) == (
            "football",
            False,
            "seven",
        )
        assert (got["team"], got["opponent"]) == ("Bar Sport", "Real Stazione")
        assert (got["score_us"], got["score_them"], got["goals"]) == (4, 2, [24, None])
        assert got["pitch"] == _load("match-heat.json")["pitch"]
        assert got["heat"] == _load("match-heat.json")["heat"]
        # What the post does not show is not there.
        assert not {"position", "events", "halves"} & set(got)
    # An app that does not read football has none, as it has no drawing.
    assert (
        client.get(f"/drawings/{drawing_id}/match", headers=reader).status_code == 404
    )


def test_a_drawing_nobody_else_sees_has_no_match_for_them(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client, 1), signed_up(client, 2)
    drawing_id = outdoors(client, me)
    drawing_of(client, me, KEYS[0], visibility="only_me")
    path = f"/drawings/{drawing_id}/match"
    assert client.get(path, headers=reading(me)).status_code == 200
    assert client.get(path, headers=reading(reader)).status_code == 404
    answer = client.get("/drawings/nothing/match", headers=reading(me))
    assert answer.status_code == 404


def test_a_run_without_its_match_or_of_another_sport_has_none(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    saved(client, me, KEYS[0], five_k(90, activity="football"))
    saved(client, me, KEYS[1], five_k(90, day=1))
    for key in KEYS[:2]:
        drawing_id = drawing_of(client, me, key)
        answer = client.get(f"/drawings/{drawing_id}/match", headers=reading(me))
        assert answer.status_code == 404


def test_without_a_token_401(client: TestClient) -> None:  # noqa: F811
    me = signed_up(client, 1)
    drawing_id = outdoors(client, me)
    assert client.get(f"/drawings/{drawing_id}/match").status_code == 401


def test_a_match_indoors_only_for_an_app_that_reads_it(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client, 1), signed_up(client, 2)
    answer = client.put(
        f"/me/indoor-matches/{INDOOR_KEY}",
        # Before the clock of the bests' tests (2026-11-03).
        json={
            **_load("indoor-match.json"),
            "started_at": "2026-11-01T19:00:00Z",
            "ended_at": "2026-11-01T20:10:00Z",
        },
        headers=me,
    )
    assert answer.status_code == 201, answer.text
    match = client.put(
        f"/me/matches/{INDOOR_KEY}", json=_load("match.json"), headers=me
    )
    assert match.status_code == 201, match.text
    drawing_id = drawing_of(client, me, INDOOR_KEY, activity="football")
    path = f"/drawings/{drawing_id}/match"
    answer = client.get(path, headers=reading(reader))
    assert answer.status_code == 200, answer.text
    got = answer.json()
    assert (got["indoor"], got["score_us"], got["goals"]) == (True, 4, [24, None])
    assert got["pitch"] is None and got["heat"] is None
    for headers in (reader, reading(reader, THIS_APP)):
        assert client.get(path, headers=headers).status_code == 404
