"""The walks of a route on the water fit in every body that keeps them
(TASK-568, defect scan 2026-12-05 item 3-1): a shape in pieces swum or
paddled walks once to each piece and once back to the outline, every lap.
The sun swum in 2 laps has 18; with at most MAX_WALKS a finished job could
not be read (a 500 on every GET /route-jobs/{id}) and the run not saved."""

from __future__ import annotations

import pytest
from pydantic import ValidationError
from route_engine.models import MAX_SWIM_LAPS, RouteRequest, RouteResult
from route_engine.swimming import SwimRequest, lapped, swim_lines

from shaperoute_api.activities import ActivityRequestBody
from shaperoute_api.app import job_body
from shaperoute_api.favorites import FavoriteRequestBody
from shaperoute_api.images import MAX_PIECES
from shaperoute_api.jobs import Job
from shaperoute_api.schemas import (
    MAX_ROUTE_WALKS,
    MAX_WALKS,
    PEN_UP_SHAPES,
    RouteResultBody,
    TrackScoreRequestBody,
)

START = (46.0671, 11.1214)


def walks_of(count: int) -> list[tuple[int, int]]:
    """`count` walks of one step each, a step apart."""
    return [(2 * k + 1, 2 * k + 2) for k in range(count)]


def points_for(walks: list[tuple[int, int]]) -> list[tuple[float, float]]:
    last = walks[-1][1] if walks else 0
    return [(START[0] + i / 10_000, START[1]) for i in range(last + 2)]


def swim(count: int) -> RouteResult:
    walks = walks_of(count)
    return RouteResult(
        points=points_for(walks),
        distance_m=2000.0,
        similarity=1.0,
        shape="sun",
        walks=walks,
        laps=2,
    )


@pytest.mark.parametrize("shape", PEN_UP_SHAPES)
def test_every_shape_in_pieces_swum_in_the_most_laps_fits(shape: str) -> None:
    request = SwimRequest(start=START, distance_m=2000, shape=shape, pen_up=True)
    _, pieces = swim_lines(request)
    # One walk to each piece and one back to the outline, every lap.
    assert (len(pieces) + 1) * MAX_SWIM_LAPS <= MAX_ROUTE_WALKS


def test_an_image_in_the_most_pieces_swum_in_the_most_laps_fits() -> None:
    assert MAX_PIECES == MAX_WALKS
    assert (MAX_PIECES + 1) * MAX_SWIM_LAPS == MAX_ROUTE_WALKS


def test_the_sun_swum_in_two_laps_has_18_walks_and_is_a_result() -> None:
    lap = walks_of(9)
    points, walks = lapped(points_for(lap), lap, 2)
    assert len(walks) == 18 > MAX_WALKS
    result = RouteResult(
        points=points, distance_m=2000.0, similarity=1.0, shape="sun", walks=walks
    )
    assert RouteResultBody.from_result(result).walks == walks


@pytest.mark.parametrize("count", [18, MAX_ROUTE_WALKS])
def test_a_finished_swim_can_be_read(count: int) -> None:
    request = RouteRequest(start=START, shape="sun", distance_m=2000)
    job = Job(job_id="j", request=request, status="done", result=swim(count))
    body = job_body(job)
    assert body.result is not None and len(body.result.walks) == count


def test_more_walks_than_any_route_has_are_refused() -> None:
    with pytest.raises(ValidationError):
        RouteResultBody.from_result(swim(MAX_ROUTE_WALKS + 1))


def test_a_run_and_a_favorite_of_a_swim_in_laps_keep_its_walks() -> None:
    result = swim(18)
    planned = {
        "points": [list(p) for p in result.points],
        "walks": [list(w) for w in result.walks],
    }
    score = TrackScoreRequestBody.model_validate(
        {
            **planned,
            "similarity": 1.0,
            "track": [
                {"point": list(p), "time_ms": 1000.0 * i}
                for i, p in enumerate(result.points)
            ],
        }
    )
    assert len(score.walks) == 18
    # A run and a favorite are kept in the database: their bodies take as
    # many walks as a result has.
    for model in (ActivityRequestBody, FavoriteRequestBody):
        limits = [
            getattr(m, "max_length", None) for m in model.model_fields["walks"].metadata
        ]
        assert MAX_ROUTE_WALKS in limits, model
