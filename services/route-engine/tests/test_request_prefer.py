"""What a request prefers of its roads is a field of RouteRequest (TASK-601
part B1, ADR-0467): empty by default, checked against quality.PREFERENCES
without saying back what was asked, and carried to the plan, by plan_route
and by the ShapeJob the API plans with."""

from __future__ import annotations

from typing import Any

import pytest

from route_engine import optimizer
from route_engine.models import PREFER_VALUES, InvalidRequestError, RouteRequest
from route_engine.nearby_starts import ShapeJob
from route_engine.quality import PREFER, PREFERENCES

ORIGIN = (46.0, 11.0)


def _heart(**fields: Any) -> RouteRequest:
    return RouteRequest(start=ORIGIN, distance_m=5000, shape="heart", **fields)


def test_nothing_is_preferred_by_default() -> None:
    assert _heart().prefer == ()
    assert _heart() == _heart(prefer=())
    assert hash(_heart()) == hash(_heart(prefer=[]))  # type: ignore[arg-type]


def test_it_is_kept_sorted_and_once_each() -> None:
    both = _heart(prefer=("quiet", "lit", "quiet"))
    assert both.prefer == ("lit", "quiet")
    assert both == _heart(prefer=("lit", "quiet"))
    assert _heart(prefer=["quiet"]).prefer == ("quiet",)  # type: ignore[arg-type]


@pytest.mark.parametrize(
    "asked",
    [
        ("green",),
        ("quiet", "<b>loud</b>"),
        ("QUIET",),
        "quiet",  # a string is not a list of them
        (3,),
        (None,),
    ],
)
def test_another_value_is_refused_without_saying_it_back(asked: Any) -> None:
    with pytest.raises(InvalidRequestError) as refused:
        _heart(prefer=asked)
    assert str(refused.value) == PREFER_VALUES
    for value in PREFERENCES:
        assert value in PREFER_VALUES
    assert "green" not in PREFER_VALUES and "loud" not in PREFER_VALUES


def test_a_word_and_the_water_take_it_too() -> None:
    word = RouteRequest(start=ORIGIN, distance_m=12000, word="CIAO", prefer=("lit",))
    assert word.prefer == ("lit",)
    swim = RouteRequest(
        start=ORIGIN,
        distance_m=1500,
        shape="circle",
        activity="swimming",
        prefer=("quiet",),
    )
    assert swim.prefer == ("quiet",)  # accepted, and never weighs the water


@pytest.mark.parametrize(
    "fields",
    [
        {"shape": "heart"},
        {"shape": "cat", "pen_up": True},
        {"word": "CIAO", "shape": None, "distance_m": 12000},
    ],
)
def test_the_job_of_a_request_carries_it(fields: dict[str, Any]) -> None:
    asked: dict[str, Any] = {"start": ORIGIN, "distance_m": 5000, **fields}
    assert ShapeJob.of_request(RouteRequest(**asked)).prefer == ()
    quiet = RouteRequest(**asked, prefer=("quiet",))
    assert ShapeJob.of_request(quiet).prefer == ("quiet",)


def test_plan_route_plans_with_the_request_s_unless_told(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: list[str] = []

    def plan(*_: Any, **__: Any) -> Any:
        seen.append(",".join(sorted(PREFER.get())))

    monkeypatch.setattr(optimizer, "_plan_route", plan)
    quiet = _heart(prefer=("quiet",))
    optimizer.plan_route(quiet, None)  # type: ignore[arg-type]
    optimizer.plan_route(_heart(), None)  # type: ignore[arg-type]
    optimizer.plan_route(quiet, None, prefer=("lit",))  # type: ignore[arg-type]
    optimizer.plan_route(quiet, None, prefer=())  # type: ignore[arg-type]
    assert seen == ["quiet", "", "lit", ""]
    assert PREFER.get() == frozenset()
