"""The bodies «Draw route» sends for the figures of TASK-347 part D
(ADR-0300): a shape of the catalogue by its name, with the pen up too, and
a ready-made picture or a turned shape by its outline, anchored where they
are on the map. The API of part A takes them as the app sends them: no
magnet, no style, no word. Only checked, never planned: the planning of an
anchored shape and image is test_anchored_requests.py's."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from route_engine.anchored import ANCHORED_ON_LAND_ONLY
from route_engine.models import InvalidRequestError

from shaperoute_api.app import to_request
from shaperoute_api.images import AnchoredRouteRequest, ImageRequest, placement_of
from shaperoute_api.schemas import ImageRouteRequestBody, RouteRequestBody

REPO = Path(__file__).resolve().parents[3]
FIXTURES = REPO / "packages" / "shared-types" / "fixtures"
# A ready-made picture's outline as the app frames it, into [-1, 1].
PICTURE = [[-1.0, -0.8], [1.0, -0.8], [0.0, 1.0], [-1.0, -0.8]]


def _shape_body() -> Any:
    # Written by the app's canvasRequest (canvasRequestAnchoredShapes.test.ts).
    return json.loads(
        (FIXTURES / "route-request-shape-anchored.json").read_text(encoding="utf-8")
    )


def test_a_shape_by_its_name_is_taken_anchored_as_the_app_sends_it() -> None:
    body = _shape_body()
    assert set(body) == {"start", "distance_m", "activity", "shape", "placement"}
    request = to_request(RouteRequestBody.model_validate(body))
    assert isinstance(request, AnchoredRouteRequest)
    assert placement_of(request) == "anchored"
    assert request.name == "heart" and request.fit is None
    assert request.distance_m == body["distance_m"]


def test_a_shape_with_the_pen_up_is_taken_anchored() -> None:
    body = {**_shape_body(), "shape": "cat", "pen_up": True, "distance_m": 6000}
    request = to_request(RouteRequestBody.model_validate(body))
    assert isinstance(request, AnchoredRouteRequest)
    assert request.pen_up is True and placement_of(request) == "anchored"


def test_a_ready_made_picture_is_taken_anchored_by_its_outline() -> None:
    # As canvasRequest sends a picture or a turned shape: no strokes, no
    # pen_up, no magnet.
    body = {
        "start": _shape_body()["start"],
        "distance_m": 6000,
        "activity": "running",
        "outline": PICTURE,
        "placement": "anchored",
    }
    request = to_request(ImageRouteRequestBody.model_validate(body))
    assert isinstance(request, ImageRequest)
    assert request.placement == "anchored" and request.fit is None


@pytest.mark.parametrize("activity", ["paddling", "snowshoeing"])
def test_never_on_the_water_or_the_snow(activity: str) -> None:
    # Why the app asks anchored on land only (useMapCanvas, anchorsHere).
    body = {**_shape_body(), "activity": activity, "distance_m": 2000}
    with pytest.raises(InvalidRequestError, match=ANCHORED_ON_LAND_ONLY):
        to_request(RouteRequestBody.model_validate(body))
