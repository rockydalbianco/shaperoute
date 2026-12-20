"""The match of a post of basketball, tennis or padel (TASK-552 part L,
ADR-0436), in a real PostgreSQL: GET /drawings/{id}/court-match gives the
score, the teams, the sets of tennis and padel and the player's own points
of basketball to whoever sees the drawing; a match indoors only to an app
that reads `indoor_court`; never the position, the taps or the periods; the
same 404 for a drawing not seen and one that is not there."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from test_court_matches import example, played
from test_court_matches import put as put_court
from test_match_posts import drawing_of, outdoors
from test_personal_bests import (
    KEYS,
    client,  # noqa: F401  (the fixtures of the bests' tests)
    database,  # noqa: F401
    signed_up,
)

from shaperoute_api.court_match_posts import (
    COURT_MATCH_POST_SQL,
    NO_COURT_MATCH_POST,
    CourtMatchPostBody,
)
from shaperoute_api.court_matches import READS_COURT_HEAT
from shaperoute_api.reads import INDOOR_COURT, READS_HEADER

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
INDOOR_KEY = "5e4d3c2b1a0f9e8d"
_THIS_APP = json.loads((FIXTURES / "reads.json").read_text(encoding="utf-8"))[
    "this_app"
]
# An app that reads a match indoors of the three sports, and one that does
# not (as every app until TASK-552 part K).
COURT_APP = ",".join(
    [*(kind for kind in _THIS_APP.split(",") if kind != INDOOR_COURT), INDOOR_COURT]
)
NO_COURT_APP = ",".join(kind for kind in COURT_APP.split(",") if kind != INDOOR_COURT)
Headers = dict[str, str]


def _load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def reading(headers: Headers, kinds: str = COURT_APP) -> Headers:
    return {**headers, READS_HEADER: kinds}


def posted(
    app: TestClient, headers: Headers, sport: str, key: str = KEYS[0], day: int = 0
) -> str:
    """A match of `sport` with its track, kept and published."""
    played(app, headers, sport, key, day)
    answer = put_court(app, headers, sport, key)
    assert answer.status_code == 201, answer.text
    return drawing_of(app, headers, key)


# --- The contract, without a database ---


def test_the_example_is_what_the_endpoint_answers() -> None:
    example_post = _load("court-match-post.json")
    body = CourtMatchPostBody.model_validate(example_post)
    assert body.model_dump(mode="json") == example_post
    # The tennis request of the contract, as a post shows it.
    tennis = example("tennis")
    assert (body.team, body.opponent, body.format) == (
        tennis["team"],
        tennis["opponent"],
        tennis["format"],
    )
    assert [set_.model_dump() for set_ in body.sets or []] == tennis["sets"]
    # Part J1: the court and heat map of the request with them.
    heated = _load("court-match-request-heat.json")
    assert example_post["court"] == heated["court"]
    assert example_post["heat"] == heated["heat"]
    # Without them, they are left out, not null.
    plain = body.model_copy(update={"court": None, "heat": None})
    assert not {"court", "heat"} & set(plain.model_dump(mode="json"))


def test_one_query_a_post() -> None:
    # One SELECT, joined: never a query per tap or per set.
    assert COURT_MATCH_POST_SQL.count("SELECT") == 1


# --- In the database ---


@pytest.mark.parametrize("sport", ["tennis", "padel"])
def test_whoever_sees_the_drawing_sees_its_sets(
    client: TestClient, sport: str  # noqa: F811
) -> None:
    me, reader = signed_up(client, 1), signed_up(client, 2)
    drawing_id = posted(client, me, sport)
    for headers in (reading(me), reading(reader)):
        answer = client.get(f"/drawings/{drawing_id}/court-match", headers=headers)
        assert answer.status_code == 200, answer.text
        got = answer.json()
        sent = example(sport)
        assert (got["activity"], got["indoor"], got["format"]) == (
            sport,
            False,
            sent["format"],
        )
        assert (got["team"], got["opponent"]) == (sent["team"], sent["opponent"])
        assert (got["score_us"], got["score_them"]) == (2, 1)
        assert got["sets"] == sent["sets"]
        assert got["points"] is None
        # What the post does not show is not there.
        assert not {"position", "events", "periods", "taps"} & set(got)


def test_basketball_says_the_players_own_points(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    drawing_id = posted(client, me, "basketball")
    answer = client.get(f"/drawings/{drawing_id}/court-match", headers=reading(me))
    assert answer.status_code == 200, answer.text
    got = answer.json()
    assert (got["score_us"], got["score_them"], got["sets"]) == (58, 52, None)
    # Two, three, a free throw and a two added at the end: 8; the rebound,
    # the foul and the assist count nothing.
    assert got["points"] == 8
    assert got["format"] is None


def test_a_drawing_not_seen_and_one_not_there_answer_the_same(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client, 1), signed_up(client, 2)
    drawing_id = posted(client, me, "tennis")
    drawing_of(client, me, KEYS[0], visibility="only_me")
    path = f"/drawings/{drawing_id}/court-match"
    assert client.get(path, headers=reading(me)).status_code == 200
    hidden = client.get(path, headers=reading(reader))
    missing = client.get(f"/drawings/{uuid4()}/court-match", headers=reading(reader))
    nonsense = client.get("/drawings/nothing/court-match", headers=reading(reader))
    for answer in (hidden, missing, nonsense):
        assert answer.status_code == 404
        assert answer.json() == hidden.json()
    assert hidden.json()["error"]["message"] == NO_COURT_MATCH_POST


def test_football_and_a_run_without_its_match_have_none(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    football = outdoors(client, me)
    played(client, me, "tennis", KEYS[1], day=1)
    bare = drawing_of(client, me, KEYS[1])
    for drawing_id in (football, bare):
        answer = client.get(f"/drawings/{drawing_id}/court-match", headers=reading(me))
        assert answer.status_code == 404
    # Football's own endpoint answers as before, and never a court match.
    assert (
        client.get(f"/drawings/{football}/match", headers=reading(me)).status_code
        == 200
    )
    tennis = posted(client, me, "tennis", KEYS[2], day=2)
    assert (
        client.get(f"/drawings/{tennis}/match", headers=reading(me)).status_code == 404
    )


def test_an_app_that_does_not_read_the_sport_has_none(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client, 1)
    drawing_id = posted(client, me, "tennis")
    # Without the header, an app of before: it reads no tennis.
    assert (
        client.get(f"/drawings/{drawing_id}/court-match", headers=me).status_code == 404
    )


def test_without_a_token_401(client: TestClient) -> None:  # noqa: F811
    me = signed_up(client, 1)
    drawing_id = posted(client, me, "tennis")
    assert client.get(f"/drawings/{drawing_id}/court-match").status_code == 401


def test_a_match_indoors_only_for_an_app_that_reads_indoor_court(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client, 1), signed_up(client, 2)
    answer = client.put(
        f"/me/indoor-court-matches/{INDOOR_KEY}",
        # Before the clock of the bests' tests (2026-11-03).
        json={
            **_load("indoor-court-match-request.json"),
            "started_at": "2026-11-01T19:00:00Z",
            "ended_at": "2026-11-01T20:10:00Z",
        },
        headers=me,
    )
    assert answer.status_code == 201, answer.text
    match = put_court(client, me, "basketball", INDOOR_KEY)
    assert match.status_code == 201, match.text
    drawing_id = drawing_of(client, me, INDOOR_KEY, activity="basketball")
    path = f"/drawings/{drawing_id}/court-match"
    answer = client.get(path, headers=reading(reader))
    assert answer.status_code == 200, answer.text
    got = answer.json()
    assert (got["indoor"], got["score_us"], got["points"]) == (True, 58, 8)
    for headers in (reader, reading(reader, NO_COURT_APP)):
        assert client.get(path, headers=headers).status_code == 404


def test_the_court_and_heat_map_only_for_an_app_that_reads_them(
    client: TestClient,  # noqa: F811
) -> None:
    me, reader = signed_up(client, 1), signed_up(client, 2)
    played(client, me, "tennis")
    heated = _load("court-match-request-heat.json")
    kept = client.put(
        f"/me/court-matches/{KEYS[0]}",
        json=heated,
        headers=reading(me, f"{COURT_APP},{READS_COURT_HEAT}"),
    )
    assert kept.status_code == 201, kept.text
    drawing_id = drawing_of(client, me, KEYS[0])
    path = f"/drawings/{drawing_id}/court-match"
    answer = client.get(
        path, headers=reading(reader, f"{COURT_APP},{READS_COURT_HEAT}")
    )
    assert answer.status_code == 200, answer.text
    assert answer.json()["court"] == heated["court"]
    assert answer.json()["heat"] == heated["heat"]
    # An app of before has the answer of before: no court, no heat map.
    before = client.get(path, headers=reading(reader))
    assert before.status_code == 200, before.text
    assert not {"court", "heat"} & set(before.json())
