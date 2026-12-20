"""POST /course: the route as a FIT course or a GPX for a sports watch
(TASK-599 part A2, ADR-0465)."""

from __future__ import annotations

import logging
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.export_fit import (
    POINT_LEFT,
    POINT_RIGHT,
    SPORT_CYCLING,
    SPORT_RUNNING,
    CoursePoint,
    to_fit_course,
    walk_points,
)
from route_engine.export_gpx import route_name, to_gpx
from route_engine.network import FileSource

from shaperoute_api import course_file
from shaperoute_api.app import create_app
from shaperoute_api.course_file import (
    FALLBACK_NAME,
    PARTNER_SPEEDS_MPS,
    CourseRequestBody,
    clean_text,
    course_file_name,
)
from shaperoute_api.run_gpx import with_type
from shaperoute_api.schemas import MAX_ROUTE_POINTS

WHEN = datetime(2026, 12, 9, 7, 30, tzinfo=UTC)
KEY = "a-long-enough-test-key"
POINTS = [
    (46.0000, 11.3000),
    (46.0010, 11.3000),
    (46.0010, 11.3014),
    (46.0000, 11.3014),
    (46.0000, 11.3000),
]


def client() -> TestClient:
    app = create_app(FileSource(Path("unused.graphml")), now=lambda: WHEN)
    return TestClient(app)


def body(**changes: Any) -> dict[str, Any]:
    data: dict[str, Any] = {
        "format": "fit",
        "name": "heart",
        "distance_m": 5000,
        "activity": "running",
        "points": [list(point) for point in POINTS],
        "directions": [
            {
                "node": 1,
                "point": [46.0010, 11.3000],
                "distance_m": 111.2,
                "turn": "right",
                "angle_deg": 90.0,
                "street": "Via\nRoma‍",
                "road_type": "residential",
                "branches": 3,
                "joined": False,
            },
            {
                "point": [46.0010, 11.3014],
                "distance_m": 219.5,
                "turn": "left",
                "street": None,
            },
            {"point": [46.0000, 11.3000], "distance_m": 0, "turn": "depart"},
        ],
        "walks": [],
    }
    data.update(changes)
    return data


def test_a_fit_course_with_the_turns_and_the_sport() -> None:
    response = client().post("/course", json=body())
    assert response.status_code == 200
    expected = to_fit_course(
        POINTS,
        "heart 5 km",
        WHEN,
        PARTNER_SPEEDS_MPS["running"],
        SPORT_RUNNING,
        [
            # The street cleaned of its newline and its joiner; a road with
            # no name has none (F2); the departure is not announced.
            CoursePoint((46.0010, 11.3000), 111.2, POINT_RIGHT, "Via Roma"),
            CoursePoint((46.0010, 11.3014), 219.5, POINT_LEFT, ""),
        ],
    )
    assert response.content == expected
    assert response.content[8:12] == b".FIT"


def test_a_ride_is_a_cycling_course_with_its_walks() -> None:
    data = body(activity="gravel_biking", directions=[], walks=[[1, 2]])
    response = client().post("/course", json=data)
    assert response.status_code == 200
    assert response.content == to_fit_course(
        POINTS,
        "heart 5 km",
        WHEN,
        PARTNER_SPEEDS_MPS["gravel_biking"],
        SPORT_CYCLING,
        walk_points(POINTS, [(1, 2)]),
    )


def test_the_gpx_is_the_one_of_post_gpx() -> None:
    data = body(format="gpx", activity="walking", walks=[[1, 2]])
    response = client().post("/course", json=data)
    assert response.status_code == 200
    document = to_gpx(POINTS, route_name("heart", 5000, WHEN), WHEN, [(1, 2)])
    assert response.text == with_type(document, "walking")


@pytest.mark.parametrize(
    ("format_", "kind", "file_name"),
    [
        ("fit", "application/vnd.ant.fit", "muw-heart-5km-2026-12-09.fit"),
        ("gpx", "application/gpx+xml", "muw-heart-5km-2026-12-09.gpx"),
    ],
)
def test_headers_give_type_and_file_name(
    format_: str, kind: str, file_name: str
) -> None:
    response = client().post("/course", json=body(format=format_))
    assert response.headers["content-type"].startswith(kind)
    assert response.headers["content-disposition"] == (
        f'attachment; filename="{file_name}"'
    )


def test_names_are_cleaned_before_the_file() -> None:
    assert clean_text(" Cuore\x00 di\t\tLevico‮\n") == "Cuore di Levico"
    request = CourseRequestBody.model_validate(body(name="\x01​"))
    assert course_file.course_name(request) == f"{FALLBACK_NAME} 5 km"
    odd = CourseRequestBody.model_validate(body(name='CIAO "x"/../é', distance_m=15000))
    assert course_file_name(odd, WHEN) == "muw-CIAO-x-15km-2026-12-09.fit"


def test_it_needs_the_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SHAPEROUTE_API_KEY", KEY)
    guarded = client()
    refused = guarded.post("/course", json=body())
    assert refused.status_code == 401
    assert refused.json()["error"]["code"] == "unauthorized"
    answer = guarded.post("/course", json=body(), headers={"X-API-Key": KEY})
    assert answer.status_code == 200


def test_a_body_too_large_is_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(course_file, "MAX_BODY_BYTES", 200)
    response = client().post("/course", json=body())
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"


@pytest.mark.parametrize(
    "changes",
    [
        {"format": "tcx"},
        {"name": ""},
        {"name": "x" * 81},
        {"activity": "flying"},
        {"distance_m": -1},
        {"points": [[46.0, 11.3]]},
        {"points": [[46.0, 11.3]] * (MAX_ROUTE_POINTS + 1)},
        {"points": [[91.0, 11.3], [46.0, 11.3]]},
        {"walks": [[3, 9]]},
        {"directions": [{"point": [46, 11], "distance_m": 1, "turn": "jump"}]},
        {"directions": [{"point": [46, 11], "distance_m": 1, "turn": "left",
                         "street": "s" * 201}]},
        {"extra": True},
    ],
)  # fmt: skip
def test_the_limits_of_the_request(changes: dict[str, Any]) -> None:
    response = client().post("/course", json=body(**changes))
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"


def test_numbers_must_be_finite() -> None:
    raw = (
        '{"format": "fit", "name": "heart", "distance_m": 5000,'
        ' "points": [[NaN, 11.3], [46.0, 11.3]]}'
    )
    response = client().post(
        "/course", content=raw, headers={"content-type": "application/json"}
    )
    assert response.status_code == 422


def test_the_log_says_only_how_many_points(caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.INFO, logger=course_file.__name__):
        client().post("/course", json=body(name="Secret place"))
    said = [r.getMessage() for r in caplog.records if r.name == course_file.__name__]
    assert said == [f"course file: {len(POINTS)} points"]


# TASK-599 F2 (code scan of 2026-12-10, points 3 and 5).


def test_a_long_name_keeps_its_kilometres() -> None:
    long = CourseRequestBody.model_validate(body(name="Cuore di Caldonazzo"))
    assert course_file.course_name(long) == "Cuore di C 5 km"
    wide = CourseRequestBody.model_validate(body(name="Città è città"))
    named = course_file.course_name(wide)
    assert named.endswith(" 5 km") and len(named.encode("utf-8")) <= 15


def test_the_date_line_is_a_route_not_an_error() -> None:
    data = body(points=[[0.0, 179.9], [0.0, 180.0]], directions=[])
    assert client().post("/course", json=data).status_code == 200


@pytest.mark.parametrize(
    "changes",
    [
        {"directions": [{"point": [500, 500], "distance_m": 1, "turn": "left"}]},
        {"directions": [{"point": [46, 11], "distance_m": 2e9, "turn": "left"}]},
        {"points": [[0.0, 0.0], [0.0, 10.0]], "directions": []},
    ],
)
def test_points_and_lengths_out_of_range_are_refused(changes: dict[str, Any]) -> None:
    response = client().post("/course", json=body(**changes))
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"
