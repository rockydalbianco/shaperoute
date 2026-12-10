"""What a request prefers reaches its own plan and no other (TASK-601,
ADR-0467): plan_route and ShapeJob set it for themselves, the worker
processes of the nearby starts get it with their job, threads and an error
in the middle leave nothing behind."""

from __future__ import annotations

import threading
from typing import Any

import networkx as nx
import numpy as np
import pytest

from route_engine import optimizer
from route_engine.models import RouteRequest
from route_engine.nearby_starts import ShapeJob, _Workers
from route_engine.network import _corridor_costs
from route_engine.quality import PREFER, TAGGED, W_BUSY, W_FOOT, W_LIT, preferring

ORIGIN = (46.0, 11.0)
OUTLINE = np.array([[0.0, 0.0], [0.0, 400.0]])


def _said() -> str:
    return ",".join(sorted(PREFER.get()))


class _Probe(ShapeJob):
    """A ShapeJob whose plan only says what it was planned with."""

    def _plan(self, start: Any, source: Any) -> Any:
        return _said()

    def _here(self, start: Any, source: Any) -> Any:
        return _said()


def _probe(*prefer: str) -> _Probe:
    return _Probe(((0.0, 0.0),), "probe", 5000, prefer=prefer)


def test_the_job_of_a_request_carries_what_it_prefers() -> None:
    plain = RouteRequest(start=ORIGIN, distance_m=5000, shape="heart")
    quiet = RouteRequest(
        start=ORIGIN, distance_m=5000, shape="heart", prefer=("quiet",)
    )
    word = RouteRequest(start=ORIGIN, distance_m=9000, word="muw", prefer=("lit",))
    assert ShapeJob.of_request(plain).prefer == ()
    assert ShapeJob.of_request(quiet).prefer == ("quiet",)
    assert ShapeJob.of_request(word).prefer == ("lit",)


def test_a_job_plans_with_its_own_and_leaves_nothing_behind() -> None:
    with preferring(["lit"]):
        assert _probe("quiet").plan(ORIGIN, None) == "quiet"
        assert _probe().here(ORIGIN, None) == ""  # not the caller's "lit"
        assert _said() == "lit"
    assert _probe().plan(ORIGIN, None) == ""  # not the job's before


def test_worker_processes_plan_with_their_job_s() -> None:
    # Real worker processes, born as on this system (spawn on the Mac,
    # the fork server on Linux): each gets its job's preferences, never
    # the parent's, and a job without any plans without any.
    with preferring(["lit"]):
        for job, said in ((_probe("quiet"), "quiet"), (_probe(), "")):
            workers = _Workers(job, [ORIGIN, (46.01, 11.01)], None)  # type: ignore[arg-type]
            try:
                for i in range(2):
                    outcome = workers.outcome(i, 60.0)
                    assert outcome is not None
                    assert outcome[0] == said
            finally:
                workers.stop()


def test_plan_route_sets_it_for_the_call_only(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[str] = []

    def plan(request: RouteRequest, *_: Any, **__: Any) -> Any:
        seen.append(_said())
        if request.distance_m == 6000:
            raise RuntimeError("no roads")

    monkeypatch.setattr(optimizer, "_plan_route", plan)
    quiet = RouteRequest(
        start=ORIGIN, distance_m=5000, shape="heart", prefer=("quiet",)
    )
    optimizer.plan_route(quiet, None)  # type: ignore[arg-type]
    plain = RouteRequest(start=ORIGIN, distance_m=5000, shape="heart")
    optimizer.plan_route(plain, None)  # type: ignore[arg-type]
    with pytest.raises(RuntimeError):
        optimizer.plan_route(
            RouteRequest(start=ORIGIN, distance_m=6000, shape="heart", prefer=("lit",)),
            None,  # type: ignore[arg-type]
        )
    assert seen == ["quiet", "", "lit"]
    assert _said() == ""


def test_an_error_in_the_middle_gives_the_one_before_back() -> None:
    with preferring(["lit"]):
        with pytest.raises(RuntimeError):
            with preferring(["quiet"]):
                raise RuntimeError("stopped")
        assert _said() == "lit"
    assert _said() == ""


def _graph() -> nx.MultiDiGraph:
    graph = nx.MultiDiGraph(crs="epsg:4326")
    graph.graph[TAGGED] = True
    for i in range(4):
        graph.add_node(i, y=46.0 + i * 0.001, x=11.0)
    roads = [
        {"highway": "secondary", "length": 111.2},
        {"highway": "residential", "length": 111.2, "lit": "yes"},
        {"highway": "footway", "length": 111.2},
    ]
    for i, data in enumerate(roads):
        graph.add_edge(i, i + 1, **data)
        graph.add_edge(i + 1, i, **data)
    return graph


EXPECTED = {
    "": (111.2, 111.2, 111.2),
    "quiet": (111.2 * (1 + W_BUSY), 111.2, 111.2 * (1 - W_FOOT)),
    "lit": (111.2, 111.2 * (1 - W_LIT), 111.2),
}


def _three(graph: nx.MultiDiGraph) -> tuple[float, float, float]:
    costs = _corridor_costs(graph, ORIGIN, OUTLINE, 0.0, 50.0)
    return costs[0, 1], costs[1, 2], costs[2, 3]


def test_one_graph_weighed_for_two_requests_in_turn() -> None:
    graph = _graph()
    for asked in ("quiet", "lit", "", "quiet", "lit", ""):
        with preferring([asked] if asked else []):
            assert _three(graph) == pytest.approx(EXPECTED[asked])
    with preferring(["quiet"]):
        with preferring(["lit"]):
            assert _three(graph) == pytest.approx(EXPECTED["lit"])
        assert _three(graph) == pytest.approx(EXPECTED["quiet"])
    assert _three(graph) == EXPECTED[""]  # exactly: no factor at all


def test_one_graph_weighed_for_three_requests_at_the_same_time() -> None:
    # As on the server: requests in threads of their own, on a graph they
    # share. Each sees its own costs, every time.
    graph = _graph()
    start = threading.Barrier(3)
    wrong: list[str] = []

    def request(asked: str) -> None:
        start.wait()
        for _ in range(200):
            with preferring([asked] if asked else []):
                if _three(graph) != pytest.approx(EXPECTED[asked]):
                    wrong.append(asked)

    threads = [threading.Thread(target=request, args=(a,)) for a in EXPECTED]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(60)
    assert not wrong
