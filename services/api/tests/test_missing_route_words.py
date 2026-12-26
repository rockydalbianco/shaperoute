"""What an API says when it has no route yet (TASK-705).

The app keeps on the phone what an API older than it cannot take yet, and
tells that answer from a true refusal by these words alone: both have the code
`http_error` (apps/mobile/src/api/notNow.ts, NO_REFUSAL). Changed here, the
app must change first, and the phones still on the version before would lose
what waits.
"""

from __future__ import annotations

import ast
from pathlib import Path

from fastapi.testclient import TestClient
from route_engine.network import FileSource

import shaperoute_api
from shaperoute_api.app import create_app
from shaperoute_api.drawings import PHOTOS_ON_THE_PHONE
from shaperoute_api.web_limits import BODY_TOO_LATE

REPO = Path(__file__).resolve().parents[3]
LEVICO_GRAPH = REPO / "services/route-engine/tests/fixtures/levico_walk_1km.graphml"
NO_ROUTE = "Not Found"
NO_METHOD = "Method Not Allowed"


def test_a_missing_route_and_a_missing_method_say_so_in_these_words() -> None:
    client = TestClient(create_app(FileSource(LEVICO_GRAPH)))
    for response, status, words in (
        (client.put("/me/not-made-yet/a1b2c3d4", json={}), 404, NO_ROUTE),
        (client.delete("/health"), 405, NO_METHOD),
    ):
        assert response.status_code == status
        assert response.json()["error"]["code"] == "http_error"
        assert response.json()["error"]["message"] == words


def test_a_body_too_late_says_so_in_these_words() -> None:
    assert BODY_TOO_LATE == "The request's body did not arrive in time."


def test_photos_of_a_run_only_its_owner_sees_are_refused_in_these_words() -> None:
    """By these words the app keeps the items tagged on them, to send when the
    run is shown again (apps/mobile/src/social/outfit/outfitKept.ts)."""
    assert PHOTOS_ON_THE_PHONE == (
        "Photos stay on the phone while only you see this run: choose Everyone or"
        " Followers first."
    )


def test_no_true_refusal_borrows_these_words() -> None:
    """A refusal in these words would wait on the phone and be sent again and
    again. The two files that use them say them of a path that is not there:
    one closed to the web, and the media of a server without their folder."""
    borrowed = {
        path.name
        for path in Path(shaperoute_api.__file__).parent.rglob("*.py")
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8")))
        if isinstance(node, ast.Constant) and node.value in (NO_ROUTE, NO_METHOD)
    }
    assert borrowed == {"message_media.py", "web_limits.py"}
