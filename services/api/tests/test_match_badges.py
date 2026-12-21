"""The badges of a match (TASK-552 part G3, ADR-0436): the first match, ten
and fifty matches, the first goal, a hat-trick and 10 km in a match
outdoors, of football and five-a-side, by the rule of the badges of the
drawings (badges.py); and, to its owner alone, whether the account recorded
a match at all, for its own «Badges»."""

from __future__ import annotations

import json
import re
from typing import get_args

from fastapi.testclient import TestClient
from test_badges import (
    REPO,
    Headers,
    badges,
    changed,
    client,  # noqa: F401  (the fixtures of the badges' tests)
    database,  # noqa: F401
    drawn,
    key,
    public_id,
    signed_up,
)

from shaperoute_api import matches
from shaperoute_api.badges import (
    LONG_MATCH_M,
    MATCH_SPORTS,
    TEN_MATCHES,
    Badge,
)
from shaperoute_api.db import Database

CONTRACT = REPO / "packages" / "shared-types" / "src" / "index.ts"


def played(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    owner: Headers,
    n: int,
    goals: int = 0,
    visibility: str = "everyone",
) -> None:
    """The n-th run published, turned into a match of football with
    `goals` of the player's own and an assist."""
    drawn(client, owner, n, visibility)
    changed(database, n, "activity = 'football'")
    events = [{"kind": "goal", "half": 1, "second": 60 * g} for g in range(goals)]
    events.append({"kind": "assist", "half": 2, "second": 30})
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO run_matches (run_id, score_us, score_them, events,"
            " updated_at) SELECT id, %s, 0, %s::jsonb, now() FROM runs"
            " WHERE key = %s",
            (goals, json.dumps(events), key(n)),
        )


def match_badges(
    client: TestClient, viewer: Headers, owner: Headers  # noqa: F811
) -> list[str]:
    drawn_ones = {"first_drawing", "ten_drawings", "long_drawing"}
    return [b for b in badges(client, viewer, owner) if b not in drawn_ones]


def plays(
    client: TestClient, viewer: Headers, owner: Headers  # noqa: F811
) -> bool | None:
    answer = client.get(f"/users/{public_id(client, owner)}", headers=viewer)
    assert answer.status_code == 200, answer.text
    value = answer.json()["plays_matches"]
    assert value is None or isinstance(value, bool)
    return value


# --- The contract, without a database ---


def test_the_sports_are_those_of_a_match() -> None:
    assert MATCH_SPORTS == tuple(get_args(matches.MatchSport))


def test_the_contract_says_the_same_badges_in_the_same_order() -> None:
    text = CONTRACT.read_text(encoding="utf-8")
    listed = re.search(r"PROFILE_BADGES = \[(.*?)\] as const", text, re.S)
    assert listed is not None
    assert re.findall(r'"([a-z_]+)"', listed.group(1)) == list(get_args(Badge))
    assert f"LONG_MATCH_M = {LONG_MATCH_M:_};" in text


# --- In the database ---


def test_a_match_published_is_the_first_match(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    drawn(client, owner, 1)
    assert match_badges(client, viewer, owner) == []
    played(client, database, owner, 2)
    assert match_badges(client, viewer, owner) == ["first_match"]
    # A drawing too: the match counts for the drawings.
    assert badges(client, viewer, owner)[0] == "first_drawing"


def test_a_goal_and_a_hat_trick(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    played(client, database, owner, 1, goals=1)
    assert match_badges(client, viewer, owner) == ["first_match", "first_goal"]
    played(client, database, owner, 2, goals=3)
    assert match_badges(client, viewer, owner) == [
        "first_match",
        "first_goal",
        "hat_trick",
    ]


def test_three_goals_in_three_matches_are_no_hat_trick(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    for n in (1, 2, 3):
        played(client, database, owner, n, goals=1)
    assert "hat_trick" not in match_badges(client, viewer, owner)


def test_ten_matches(client: TestClient, database: Database) -> None:  # noqa: F811
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    for n in range(1, TEN_MATCHES):
        played(client, database, owner, n)
    assert match_badges(client, viewer, owner) == ["first_match"]
    played(client, database, owner, TEN_MATCHES)
    assert match_badges(client, viewer, owner) == ["first_match", "ten_matches"]


def test_ten_km_only_outdoors(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    played(client, database, owner, 1)
    changed(database, 1, f"distance_m = {LONG_MATCH_M}")
    assert match_badges(client, viewer, owner) == ["first_match", "ten_km_match"]
    # Indoors, without its track, the metres are an estimate: no badge.
    changed(database, 1, "track = NULL")
    assert match_badges(client, viewer, owner) == ["first_match"]


def test_a_run_of_10_km_is_no_match(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    drawn(client, owner, 1)
    changed(database, 1, f"distance_m = {LONG_MATCH_M}")
    assert match_badges(client, viewer, owner) == []


def test_a_private_match_makes_no_badge_but_counts_as_played(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    assert plays(client, owner, owner) is False
    played(client, database, owner, 1, goals=3, visibility="only_me")
    assert match_badges(client, viewer, owner) == []
    assert match_badges(client, owner, owner) == []
    # Its own «Badges» shows them; nobody else is told.
    assert plays(client, owner, owner) is True
    assert plays(client, viewer, owner) is None
