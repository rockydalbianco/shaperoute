"""The sets won of a match of tennis or padel (TASK-552, the user's «Sì,
correggi il conteggio dei set» of 2026-12-21): only a finished set counts;
the API takes that count and, from an app of before, every set ahead."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from pydantic import ValidationError

from shaperoute_api.court_matches import (
    CourtMatchRequestBody,
    SetBody,
    is_set_finished,
    sets_ahead,
    sets_won,
)

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)


def sets(*games: tuple[int, int]) -> list[SetBody]:
    return [SetBody(us=us, them=them) for us, them in games]


def request(**changes: Any) -> dict[str, Any]:
    path = FIXTURES / "court-match-request-tennis.json"
    return {**json.loads(path.read_text(encoding="utf-8")), **changes}


@pytest.mark.parametrize(
    "games", [(6, 4), (6, 0), (4, 6), (7, 5), (7, 6), (6, 7), (8, 6), (70, 68)]
)
def test_a_finished_set(games: tuple[int, int]) -> None:
    assert is_set_finished(sets(games)[0])


@pytest.mark.parametrize(
    "games", [(2, 1), (0, 0), (5, 4), (6, 5), (6, 6), (5, 5), (7, 7), (8, 7)]
)
def test_a_set_not_finished(games: tuple[int, int]) -> None:
    assert not is_set_finished(sets(games)[0])


def test_a_set_stopped_in_the_middle_counts_for_neither() -> None:
    # The indoor padel of the photos: 2–0 before, now 1–0.
    assert sets_won(sets((6, 4), (2, 1))) == (1, 0)
    assert sets_ahead(sets((6, 4), (2, 1))) == (2, 0)
    assert sets_won(sets((6, 4), (3, 6), (2, 1))) == (1, 1)
    assert sets_won(sets((6, 4), (3, 6), (7, 6))) == (2, 1)
    assert sets_won([]) == (0, 0)


def test_the_api_takes_the_new_count_and_the_one_of_before() -> None:
    stopped = [{"us": 6, "them": 4}, {"us": 2, "them": 1}]
    new = CourtMatchRequestBody.model_validate(
        request(sets=stopped, score_us=1, score_them=0)
    )
    assert (new.score_us, new.score_them) == (1, 0)
    # An app of before sends every set ahead: still taken.
    before = CourtMatchRequestBody.model_validate(
        request(sets=stopped, score_us=2, score_them=0)
    )
    assert (before.score_us, before.score_them) == (2, 0)
    # Any other score is not.
    with pytest.raises(ValidationError):
        CourtMatchRequestBody.model_validate(
            request(sets=stopped, score_us=0, score_them=1)
        )
    # The example, all finished: one count, the same.
    assert CourtMatchRequestBody.model_validate(request()).score_us == 2
