"""The post of a run indoors sent in a message (TASK-672 part S2,
ADR-0489): an app that does not read `indoor_run` is given no card of it,
as for a post it may not open."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient
from test_message_posts import (
    READS,
    WITH,
    attached,
    client,  # noqa: F401  (the fixtures of the posts in a message)
    database,  # noqa: F401
    expo,  # noqa: F401
    resend,  # noqa: F401
    talking,
    wall,  # noqa: F401
)
from test_messages import page

from shaperoute_api.messages import READS_POST
from shaperoute_api.reads import READS_HEADER

KEY = "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed"
INDOORS = {READS_HEADER: f"{READS_POST},running,trackless,indoor_run"}


def test_an_app_that_does_not_read_it_is_given_no_card(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = talking(client)
    now = client.app.state.accounts.now()  # type: ignore[attr-defined]
    ended = now - timedelta(minutes=1)
    saved = client.put(
        f"/me/indoor-runs/{KEY}",
        json={
            "activity": "running",
            "started_at": (ended - timedelta(hours=1)).isoformat(),
            "ended_at": ended.isoformat(),
            "distance_m": 8200,
        },
        headers=ada,
    )
    assert saved.status_code == 201, saved.text
    drawing = client.put(
        f"/me/activities/{KEY}/drawing",
        json={"title": "Treadmill", "visibility": "everyone"},
        headers=ada,
    )
    assert drawing.status_code == 200, drawing.text
    post_id = str(drawing.json()["id"])
    attached(client, ada, bob, post_id)

    def card(headers: dict[str, str]) -> Any:
        latest = page(client, headers, ada, **WITH)["messages"][0]
        assert latest["attachment"]["kind"] == "post"
        return latest["attachment"]["post"]

    # The app out today, and one that says `trackless` without `indoor_run`.
    assert card({**bob, **READS}) is None
    assert card({**bob, READS_HEADER: f"{READS_POST},running,trackless"}) is None
    assert card({**bob, **INDOORS})["id"] == post_id
