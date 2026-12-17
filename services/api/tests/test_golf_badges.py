"""The badges of golf (TASK-552 part G5, ADR-0436): the first par and the
first birdie on any hole of a round, a round under 100 and under 90 strokes
only of 18 holes all played; with them a round counts as a match for the
first, ten and fifty matches, and `golf` is in the owner's match_sports.
All of it only for an app that says `golf_badges` in X-MuW-Reads: without
it the profile is the one of before, byte for byte."""

from __future__ import annotations

from typing import Any, get_args

import psycopg
import pytest
from fastapi.testclient import TestClient
from test_badges import (
    Headers,
    changed,
    client,  # noqa: F401  (the fixtures of the badges' tests)
    database,  # noqa: F401
    drawn,
    key,
    public_id,
    signed_up,
)
from test_court_badges import court

from shaperoute_api import golf_rounds, profiles
from shaperoute_api.badges import (
    GOLF,
    READS_COURT_BADGES,
    READS_GOLF_BADGES,
    ROUND_HOLES,
    TEN_MATCHES,
    UNDER_90,
    UNDER_100,
)
from shaperoute_api.db import Database

DRAWN = {"first_drawing", "ten_drawings", "long_drawing"}
GOLF_READS = {
    "X-MuW-Reads": f"swimming, {READS_COURT_BADGES}, {READS_GOLF_BADGES.upper()} "
}
COURT_READS = {"X-MuW-Reads": f"swimming,{READS_COURT_BADGES}"}


def holes(*scores: tuple[int, int]) -> list[dict[str, Any]]:
    """The holes played, numbered from 1, as (par, strokes)."""
    return [
        {"number": i, "par": par, "strokes": strokes, "putts": 1, "fairway_hit": None}
        for i, (par, strokes) in enumerate(scores, start=1)
    ]


def even(total: int, count: int = ROUND_HOLES) -> list[dict[str, Any]]:
    """`count` holes of par 3 adding up to `total` strokes, none at par."""
    base, extra = divmod(total, count)
    assert base >= 4, "every hole over par"
    return holes(*((3, base + (1 if i < extra else 0)) for i in range(count)))


def rounded(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    owner: Headers,
    n: int,
    played: list[dict[str, Any]],
    holes_count: int = ROUND_HOLES,
    visibility: str = "everyone",
) -> None:
    """The n-th run published, turned into golf, with this round saved by
    the API as the app sends it."""
    drawn(client, owner, n, visibility)
    changed(database, n, f"activity = '{GOLF}'")
    answer = client.put(
        f"/me/golf-rounds/{key(n)}",
        json={"holes_count": holes_count, "holes": played},
        headers=owner,
    )
    assert answer.status_code == 201, answer.text


def profile(
    client: TestClient,  # noqa: F811
    viewer: Headers,
    owner: Headers,
    reads: Headers | None = None,
) -> dict[str, Any]:
    answer = client.get(
        f"/users/{public_id(client, owner)}",
        headers={**viewer, **(GOLF_READS if reads is None else reads)},
    )
    assert answer.status_code == 200, answer.text
    body: dict[str, Any] = answer.json()
    return body


def golf_badges(
    client: TestClient, viewer: Headers, owner: Headers  # noqa: F811
) -> list[str]:
    return [b for b in profile(client, viewer, owner)["badges"] if b not in DRAWN]


# --- The contract, without a database ---


def test_the_sport_is_that_of_a_round() -> None:
    assert GOLF == golf_rounds.GOLF
    played = get_args(profiles.PlayedSportName)
    assert played == get_args(profiles.MatchSportName) + (GOLF,)
    assert (UNDER_100, UNDER_90, ROUND_HOLES) == (100, 90, 18)


# --- In the database ---


def test_par_and_birdie_on_any_hole(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    # A bogey alone: a match, no par.
    rounded(client, database, owner, 1, holes((4, 5)), holes_count=9)
    assert golf_badges(client, viewer, owner) == ["first_match"]
    # A par on a round of nine left halfway: the par, not the birdie.
    rounded(client, database, owner, 2, holes((4, 6), (3, 3)), holes_count=9)
    assert golf_badges(client, viewer, owner) == ["first_match", "first_par"]
    # An eagle is a birdie or better, and a par too.
    rounded(client, database, owner, 3, holes((5, 3)), holes_count=18)
    assert golf_badges(client, viewer, owner) == [
        "first_match",
        "first_par",
        "first_birdie",
    ]


def test_under_100_and_90_only_of_18_holes_all_played(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    # 100 strokes: not under 100.
    rounded(client, database, owner, 1, even(UNDER_100))
    assert golf_badges(client, viewer, owner) == ["first_match"]
    # 17 holes of a round of 18, 70 strokes: not a whole round.
    rounded(client, database, owner, 2, even(UNDER_100 - 1)[:17])
    # Nine holes of 54 strokes, in a round of nine: never.
    rounded(client, database, owner, 3, even(54, 9), holes_count=9)
    assert golf_badges(client, viewer, owner) == ["first_match"]
    # 99: under 100; 90: not under 90.
    rounded(client, database, owner, 4, even(UNDER_100 - 1))
    rounded(client, database, owner, 5, even(UNDER_90))
    assert golf_badges(client, viewer, owner) == ["first_match", "under_100"]
    # 89: both.
    rounded(client, database, owner, 6, even(UNDER_90 - 1))
    assert golf_badges(client, viewer, owner) == [
        "first_match",
        "under_100",
        "under_90",
    ]


def test_private_hidden_imported_or_another_sport_make_no_badge(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    rounded(client, database, owner, 1, even(80), visibility="only_me")
    rounded(client, database, owner, 2, even(80))
    changed(database, 2, "source = 'file'")
    rounded(client, database, owner, 3, holes((4, 2)))
    with database.connect() as conn:
        conn.execute(
            "UPDATE drawings SET hidden_at = now()"
            " WHERE run_id = (SELECT id FROM runs WHERE key = %s)",
            (key(3),),
        )
    # A round left on a run that is golf no more.
    rounded(client, database, owner, 4, even(80))
    changed(database, 4, "activity = 'football'")
    assert golf_badges(client, viewer, owner) == ["first_match"]
    # Its owner sees the private one, never the hidden or imported ones.
    assert golf_badges(client, owner, owner) == [
        "first_match",
        "under_100",
        "under_90",
    ]


def test_the_matches_count_the_rounds_too(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    for n in range(1, TEN_MATCHES):
        rounded(client, database, owner, n, holes((4, 5)), holes_count=9)
    court(client, database, owner, TEN_MATCHES, "tennis")
    assert golf_badges(client, viewer, owner) == ["first_match", "ten_matches"]
    # With the court alone the rounds are no matches.
    court_only = profile(client, viewer, owner, COURT_READS)["badges"]
    assert [b for b in court_only if b not in DRAWN] == ["first_match"]


def test_without_golf_badges_the_answer_of_before(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    rounded(client, database, owner, 1, even(UNDER_90 - 1))
    rounded(client, database, owner, 2, holes((4, 3)), holes_count=9)
    for who in (owner, viewer):
        for reads in ({}, {"X-MuW-Reads": "swimming,photo_urls"}, COURT_READS):
            answer = client.get(
                f"/users/{public_id(client, owner)}", headers={**who, **reads}
            )
            assert answer.status_code == 200
            before = answer.json()
            assert [b for b in before["badges"] if b not in DRAWN] == []
            assert GOLF not in (before.get("match_sports") or [])
    # With it, the same profile but the badges and the sports.
    before = profile(client, viewer, owner, COURT_READS)
    after = profile(client, viewer, owner)
    assert set(after) == set(before)
    assert {k: v for k, v in after.items() if k != "badges"} == {
        k: v for k, v in before.items() if k != "badges"
    }


def test_golf_in_the_sports_only_to_its_owner(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    assert profile(client, owner, owner)["match_sports"] == []
    rounded(client, database, owner, 1, holes((4, 5)), visibility="only_me")
    court(client, database, owner, 2, "padel")
    assert profile(client, owner, owner)["match_sports"] == ["padel", GOLF]
    assert profile(client, owner, owner, COURT_READS)["match_sports"] == ["padel"]
    # golf_badges alone: the sports too, golf with them.
    alone = {"X-MuW-Reads": READS_GOLF_BADGES}
    assert profile(client, owner, owner, alone)["match_sports"] == ["padel", GOLF]
    assert "match_sports" not in profile(client, viewer, owner)


def test_one_query_however_many_rounds(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    owner, viewer = signed_up(client, 1), signed_up(client, 2)
    rounded(client, database, owner, 1, even(80))
    counted: list[str] = []
    real = psycopg.Connection.execute

    def execute(
        self: psycopg.Connection[Any], query: Any, *args: Any, **kw: Any
    ) -> Any:
        counted.append(str(query))
        return real(self, query, *args, **kw)

    owner_id = public_id(client, owner)
    monkeypatch.setattr(psycopg.Connection, "execute", execute)
    client.get(f"/users/{owner_id}", headers={**viewer, **GOLF_READS})
    one = len(counted)
    monkeypatch.undo()
    for n in range(2, 7):
        rounded(client, database, owner, n, even(80))
    monkeypatch.setattr(psycopg.Connection, "execute", execute)
    counted.clear()
    client.get(f"/users/{owner_id}", headers={**viewer, **GOLF_READS})
    assert len(counted) == one
    assert sum("run_golf_rounds" in q for q in counted) == 1
