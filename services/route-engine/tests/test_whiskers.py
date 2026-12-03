"""Whiskers as the eye sees them, and the clean route first (TASK-447,
ADR-0368).

The user's choices: for the shapes that weigh their whiskers, a clean
route (whiskers up to 3% of its length) goes first when it is at least
0.85 alike, 1% of whiskers costing 1 point of similarity; below that the
route of before stays; the more alike route stays among the others.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import pytest
from test_kept_per_graph import TRENTO, _grid
from test_nearby_starts import ORIGIN, STEP_M, GridSource, _plan

from route_engine.geo import LatLon, local_to_latlon
from route_engine.models import RouteResult
from route_engine.nearby_starts import (
    Tried,
    _choose,
    _choose_clean,
    clean_score,
    plan_nearby,
    score,
)
from route_engine.network import BBox, nearest_nodes
from route_engine.optimizer import (
    SHAPE_POINTS,
    Plan,
    Search,
    _search,
    doubled_weight,
    search,
    tilt_limit,
)
from route_engine.shapes import get_shape
from route_engine.whiskers import (
    CLEAN_DISTANCE,
    CLEAN_FLOOR,
    CLEAN_SHARE,
    clean,
    drawn_twice_share,
    loop_share,
    whisker_share,
)


def at(*xy: tuple[float, float]) -> list[LatLon]:
    return [local_to_latlon(ORIGIN, x, y) for x, y in xy]


# A square of 400 m sides, 1600 m around.
SQUARE = at((0, 0), (400, 0), (400, 400), (0, 400), (0, 0))
# Out 100 m along one pavement and back along the other, 10 m apart: no
# edge is run twice, the eye sees a whisker.
PAVEMENTS = at(
    (0, 0), (200, 0), (200, 100), (210, 100), (210, 0),
    (400, 0), (400, 400), (0, 400), (0, 0),
)  # fmt: skip
# A loop of 50 m sides, 200 m around, out of a corner.
LOOP = at(
    (0, 0), (400, 0), (450, 0), (450, 50), (400, 50), (400, 0),
    (400, 400), (0, 400), (0, 0),
)  # fmt: skip


def test_a_plain_loop_has_no_whiskers() -> None:
    assert drawn_twice_share(SQUARE) == 0.0
    assert loop_share(SQUARE) == 0.0  # closing at the start is no loop
    assert whisker_share(SQUARE) == 0.0
    assert clean(SQUARE)


def test_out_and_back_on_the_two_pavements_is_a_whisker() -> None:
    share = drawn_twice_share(PAVEMENTS)
    # 2 x 100 m of the 1820 m, give or take the 10 m samples at its ends.
    assert share == pytest.approx(200 / 1820, abs=0.02)
    assert not clean(PAVEMENTS)


def test_a_turn_back_onto_the_other_pavement_counts_twice() -> None:
    """Out on one pavement and back on the other is drawn twice and closes
    a small loop: both count, as in the measure the user chose on."""
    assert loop_share(PAVEMENTS) > 0.0
    assert whisker_share(PAVEMENTS) == pytest.approx(
        drawn_twice_share(PAVEMENTS) + loop_share(PAVEMENTS)
    )


def test_a_small_loop_is_a_whisker() -> None:
    share = loop_share(LOOP)
    assert share == pytest.approx(200 / 1800, abs=0.02)
    assert whisker_share(LOOP) >= share
    assert not clean(LOOP)


def test_what_the_shape_draws_itself_is_not_a_whisker() -> None:
    # The pavements drawn by the shape too (a stroke out and back): nothing.
    assert whisker_share(PAVEMENTS, PAVEMENTS) == 0.0
    assert whisker_share(PAVEMENTS, SQUARE) == pytest.approx(
        drawn_twice_share(PAVEMENTS) + loop_share(PAVEMENTS)
    )
    # Never below 0: a route cleaner than its shape.
    assert whisker_share(SQUARE, PAVEMENTS) == 0.0


def test_the_choices_of_the_user() -> None:
    assert CLEAN_SHARE == 0.03
    assert CLEAN_FLOOR == 0.85
    assert CLEAN_DISTANCE == 0.15


# --- The choice among the starts ---


def _result(
    points: list[LatLon], similarity: float, shape: str, metres: float = 1600.0
) -> Plan:
    return Plan(RouteResult(points, metres, similarity, shape), None)


def _tried(*plans: Plan) -> list[Tried]:
    return [
        Tried(ORIGIN, 0.0 if i == 0 else 60.0, p, score(p, 1600.0), 1.0)
        for i, p in enumerate(plans)
    ]


def _cleaner(tried: list[Tried]) -> int | None:
    before = _choose(tried)
    assert before is not None
    return _choose_clean(tried, 1600.0, before)


def test_a_clean_route_goes_first_and_one_point_a_percent() -> None:
    whiskered = _result(PAVEMENTS, 0.94, "heart")
    plain = _result(SQUARE, 0.87, "heart")
    tried = _tried(whiskered, plain)
    assert _choose(tried) == 0  # before: the more alike
    assert _cleaner(tried) == 1
    loss = whisker_share(PAVEMENTS)
    assert clean_score(whiskered, 1600.0) == pytest.approx(0.94 - loss)
    assert clean_score(plain, 1600.0) == pytest.approx(0.87)


def test_a_route_with_few_whiskers_and_more_alike_keeps_its_place() -> None:
    """1% of whiskers costs 1 point: a route as many points more alike than
    the clean one as its whiskers, and 2 more, stays first."""
    alike = 0.85 + whisker_share(LOOP) + 0.02
    tried = _tried(_result(LOOP, alike, "heart"), _result(SQUARE, 0.85, "heart"))
    assert _cleaner(tried) is None


def test_fewer_whiskers_win_without_being_clean() -> None:
    """A star's tips always look like whiskers: a route with fewer of them
    and as alike goes first, though not clean (the user's rule: 1% = 1
    point, at least 0.85)."""
    # The same turn back onto the other pavement, 50 m long instead of 100.
    short = at(
        (0, 0), (200, 0), (200, 50), (210, 50), (210, 0),
        (400, 0), (400, 400), (0, 400), (0, 0),
    )  # fmt: skip
    fewer = whisker_share(short)
    assert CLEAN_SHARE < fewer < whisker_share(PAVEMENTS)
    alike = 0.95 - (whisker_share(PAVEMENTS) - fewer) + 0.03
    tried = _tried(_result(PAVEMENTS, 0.95, "star"), _result(short, alike, "star"))
    assert _choose(tried) == 0
    assert _cleaner(tried) == 1


def test_too_far_from_the_distance_the_choice_of_before() -> None:
    """The user's limit: a route with fewer whiskers goes first only within
    15% of the distance asked (the horse of Levico, 11.8 km of 10)."""
    whiskered = _result(PAVEMENTS, 0.94, "heart")
    for metres, first in ((1600.0 * 1.14, 1), (1600.0 * 1.16, None)):
        tried = _tried(whiskered, _result(SQUARE, 0.93, "heart", metres))
        assert _cleaner(tried) == first


def test_below_the_floor_the_choice_of_before() -> None:
    tried = _tried(_result(PAVEMENTS, 0.94, "heart"), _result(SQUARE, 0.84, "heart"))
    assert _cleaner(tried) is None


def test_other_shapes_choose_as_before() -> None:
    for shape in ("cat", "fish", "CIAO", ""):
        assert doubled_weight(shape) == 0.0
        tried = _tried(_result(PAVEMENTS, 0.94, shape), _result(SQUARE, 0.87, shape))
        assert _cleaner(tried) is None
        assert clean_score(tried[0].plan, 1600.0) is None  # type: ignore[arg-type]


SIDE = 10  # the loops of the job below: SIDE steps of STEP_M a side


@dataclass(frozen=True)
class HeartJob:
    """A «heart» whose plan is a square loop from the start's node, as
    alike as `at_start` at the start and `elsewhere` elsewhere."""

    at_start: float
    elsewhere: float
    distance_m: int = int(4 * SIDE * STEP_M)

    def area(self, start: LatLon) -> BBox:
        return (0.0, 0.0, 0.0, 0.0)

    def plan(self, start: LatLon, source: Any) -> Plan:
        graph = source.load(self.area(start))
        [(i, j)], _ = nearest_nodes(graph, [start])
        east = [(i + k, j) for k in range(SIDE)]
        north = [(i + SIDE, j + k) for k in range(SIDE)]
        west = [(i + SIDE - k, j + SIDE) for k in range(SIDE)]
        south = [(i, j + SIDE - k) for k in range(SIDE + 1)]
        similarity = self.at_start if (i, j) == (0, 0) else self.elsewhere
        plan = _plan(graph, east + north + west + south, similarity, 0.0)
        result = RouteResult(
            plan.result.points, plan.result.distance_m, similarity, "heart"
        )
        return Plan(result, plan.search)

    here = plan


def test_the_way_to_a_nearby_start_and_back_is_a_whisker() -> None:
    """The start's own route is clean at 0.87; the nearby starts' are 0.94
    alike, with the way there and back 60 m each: whiskers as the eye sees
    them. The clean one goes first, and the most alike comes next."""
    found = plan_nearby(HeartJob(0.87, 0.94), ORIGIN, GridSource(), processes=False)
    assert found.chosen == 0
    assert found.plan.result.similarity == 0.87
    alternatives = found.plan.alternatives
    assert alternatives and alternatives[0].result.similarity == 0.94
    before = max(
        (i for i, t in enumerate(found.tried) if t.score is not None),
        key=lambda i: found.tried[i].score,  # type: ignore[arg-type,return-value]
    )
    assert before != 0  # the choice of before was a nearby start


# --- The search ---


def _search_of(name: str, distance_m: float, cleaner: bool) -> Search:
    shape = tuple(get_shape(name)(SHAPE_POINTS))
    run = search if cleaner else _search
    return run(
        _grid(TRENTO, 60.0, 3000.0),
        shape,
        TRENTO,
        distance_m,
        max_tilt_deg=tilt_limit(name),
        doubled=doubled_weight(name),
    )


def test_a_clean_search_result_is_the_search_of_before() -> None:
    """The grid's heart is clean at once: the same search, trace for trace."""
    before, now = _search_of("heart", 5000.0, False), _search_of("heart", 5000.0, True)
    assert whisker_share(before.best.route.points, before.best.shape) <= CLEAN_SHARE
    assert [a.route.points for a in now.attempts] == [
        a.route.points for a in before.attempts
    ]
    assert now.best.route.points == before.best.route.points


def test_a_search_with_whiskers_looks_for_a_cleaner_route() -> None:
    """The grid's snail at 3 km: the search of before ends on a route with
    whiskers; looked for, one with fewer, at least 0.85 alike and cheaper
    with 1% of whiskers for 1 point, is the result."""
    before, now = _search_of("snail", 3000.0, False), _search_of("snail", 3000.0, True)
    was = whisker_share(before.best.route.points, before.best.shape)
    assert was > CLEAN_SHARE
    assert now.best.whiskers is not None and now.best.whiskers < was
    assert now.best.similarity >= CLEAN_FLOOR
