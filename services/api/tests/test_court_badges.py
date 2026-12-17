"""The badges of basketball, tennis and padel (TASK-552 part G4, ADR-0436):
20 points in a match, the first three-pointer, the first set won and ten
aces, indoors too; with them the first, ten and fifty matches of the five
sports; and, to its owner alone, the sports of its matches. All of it only
for an app that says `court_badges` in X-MuW-Reads: without it the profile
is the one of before (the badges of a match of football alone)."""

from __future__ import annotations

import json
from typing import Any, get_args

from fastapi.testclient import TestClient
from test_badges import (
    FIXTURES,
    Headers,
    changed,
    client,  # noqa: F401  (the fixtures of the badges' tests)
    database,  # noqa: F401
    drawn,
    key,
    public_id,
    signed_up,
)

from shaperoute_api import court_matches, profiles
from shaperoute_api.badges import (
    ALL_MATCH_SPORTS,
    COURT_SPORTS,
    MATCH_SPORTS,
    READS_COURT_BADGES,
    TEN_ACES,
    TEN_MATCHES,
    TWENTY_POINTS,
)
from shaperoute_api.db import Database

DRAWN = {"first_drawing", "ten_drawings", "long_drawing"}
COURT = {"X-MuW-Reads": f"swimming, {READS_COURT_BADGES.upper()} "}


def court(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    owner: Headers,
    n: int,
    sport: str,
    taps: dict[str, int] | None = None,
    sets: list[tuple[int, int]] | None = None,
    visibility: str = "everyone",
) -> None:
    """The n-th run published, turned into a match of `sport` with these
    taps of the player's own and these sets."""
    drawn(client, owner, n, visibility)
    changed(database, n, f"activity = '{sport}'")
    events = [
        {"kind": kind, "half": 1, "second": 10 * i}
        for kind, count in (taps or {}).items()
        for i in range(count)
    ]
    won = sum(us > them for us, them in sets or [])
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO run_matches (run_id, score_us, score_them, events,"
            " sets, updated_at) SELECT id, %s, %s, %s::jsonb, %s::jsonb, now()"
            " FROM runs WHERE key = %s",
            (
                won if sets is not None else 90,
                len(sets or []) - won if sets is not None else 80,
                json.dumps(events),
                (
                    None
                    if sets is None
                    else json.dumps([{"us": u, "them": t} for u, t in sets])
                ),
                key(n),
            ),
        )


def profile(
    client: TestClient,  # noqa: F811
    viewer: Headers,
    owner: Headers,
    reads: Headers | None = None,
) -> dict[str, Any]:
    answer = client.get(
        f"/users/{public_id(client, owner)}",
        headers={**viewer, **(COURT if reads is None else reads)},
    )
    assert answer.status_code == 200, answer.text
    body: dict[str, Any] = answer.json()
    return body


def match_badges(
    client: TestClient, viewer: Headers, owner: Headers  # noqa: F811
) -> list[str]:
    return [b for b in profile(client, viewer, owner)["badges"] if b not in DRAWN]


# --- The contract, without a database ---


def test_the_sports_are_those_of_a_match() -> None:
    assert COURT_SPORTS == court_matches.COURT_SPORTS
    assert ALL_MATCH_SPORTS == MATCH_SPORTS + COURT_SPORTS
    assert ALL_MATCH_SPORTS == get_args(profiles.MatchSportName)


# --- In the database ---


def test_twenty_points_in_one_match_not_in_two(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    # 19 points: 2 × 5 + 2 × 1 + 7 × 1, and no three-pointer.
    court(client, database, owner, 1, "basketball", {"two": 6, "free_throw": 7})
    court(client, database, owner, 2, "basketball", {"two": 1, "rebound": 9})
    assert match_badges(client, viewer, owner) == ["first_match"]
    # 20: 3 × 5 + 2 × 2 + 1, with a three-pointer.
    court(
        client,
        database,
        owner,
        3,
        "basketball",
        {"three": 5, "two": 2, "free_throw": 1, "assist": 4},
    )
    assert match_badges(client, viewer, owner) == [
        "first_match",
        "twenty_points",
        "first_three",
    ]
    assert TWENTY_POINTS == 20


def test_a_set_won_and_ten_aces_over_the_matches(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    court(client, database, owner, 1, "tennis", {"ace": 6}, sets=[(4, 6), (3, 6)])
    assert match_badges(client, viewer, owner) == ["first_match"]
    court(client, database, owner, 2, "padel", {"ace": TEN_ACES - 6}, sets=[(7, 5)])
    assert match_badges(client, viewer, owner) == [
        "first_match",
        "first_set",
        "ten_aces",
    ]


def test_no_sets_no_first_set(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    court(client, database, owner, 1, "tennis", {"ace": 1})
    assert match_badges(client, viewer, owner) == ["first_match"]


def test_indoors_too(client: TestClient, database: Database) -> None:  # noqa: F811
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    court(client, database, owner, 1, "basketball", {"three": 7})
    court(client, database, owner, 2, "padel", {"ace": TEN_ACES}, sets=[(6, 0)])
    changed(database, 1, "track = NULL")
    changed(database, 2, "track = NULL")
    assert match_badges(client, viewer, owner) == [
        "first_match",
        "twenty_points",
        "first_three",
        "first_set",
        "ten_aces",
    ]


def test_each_badge_reads_its_own_sport(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    # A tennis match of three-pointers and a basketball one of aces and
    # sets, as the API never keeps them: no badge of either sport.
    court(client, database, owner, 1, "tennis", {"three": 7})
    court(client, database, owner, 2, "basketball", {"ace": TEN_ACES}, sets=[(6, 0)])
    assert match_badges(client, viewer, owner) == ["first_match"]


def test_the_matches_count_the_five_sports(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    sports = ["football", "futsal", "basketball", "tennis", "padel"]
    for n in range(1, TEN_MATCHES + 1):
        court(client, database, owner, n, sports[n % 5])
    assert match_badges(client, viewer, owner) == ["first_match", "ten_matches"]


def test_private_hidden_or_imported_make_no_badge(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    court(client, database, owner, 1, "basketball", {"three": 7}, visibility="only_me")
    court(client, database, owner, 2, "tennis", {"ace": TEN_ACES}, sets=[(6, 0)])
    changed(database, 2, "source = 'file'")
    court(client, database, owner, 3, "padel", {"ace": TEN_ACES}, sets=[(6, 0)])
    with database.connect() as conn:
        conn.execute(
            "UPDATE drawings SET hidden_at = now()"
            " WHERE run_id = (SELECT id FROM runs WHERE key = %s)",
            (key(3),),
        )
    assert match_badges(client, viewer, owner) == []
    assert match_badges(client, owner, owner) == []


def test_without_court_badges_the_answer_of_before(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    court(client, database, owner, 1, "basketball", {"three": 7})
    court(client, database, owner, 2, "tennis", {"ace": TEN_ACES}, sets=[(6, 0)])
    for who in (owner, viewer):
        for reads in ({}, {"X-MuW-Reads": "swimming,photo_urls"}):
            before = profile(client, who, owner, reads)
            # No match of football: no badge of a match, as before G4.
            assert [b for b in before["badges"] if b not in DRAWN] == []
            assert "match_sports" not in before
            # The fields of the contract's example, no more, no fewer.
            example = json.loads(
                (FIXTURES / "public-profile.json").read_text(encoding="utf-8")
            )
            assert set(before) == set(example) - {"match_sports"}
    # With it, the same profile and the badges more, with the same reads.
    after = profile(
        client,
        viewer,
        owner,
        {"X-MuW-Reads": f"swimming,photo_urls,{READS_COURT_BADGES}"},
    )
    assert set(after) - set(before) == set()
    assert {k: v for k, v in after.items() if k != "badges"} == {
        k: v for k, v in before.items() if k != "badges"
    }


def test_the_sports_of_its_matches_only_to_its_owner(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    assert profile(client, owner, owner)["match_sports"] == []
    court(client, database, owner, 1, "padel", visibility="only_me")
    court(client, database, owner, 2, "football", visibility="only_me")
    court(client, database, owner, 3, "padel")
    # Published or not, once each, in a fixed order.
    assert profile(client, owner, owner)["match_sports"] == ["football", "padel"]
    assert "match_sports" not in profile(client, viewer, owner)
    assert profile(client, owner, owner)["plays_matches"] is True
