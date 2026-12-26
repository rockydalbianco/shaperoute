"""A run indoors added from Apple Health takes part in no contest (TASK-672
part S2, ADR-0489): it is saved as imported (`source` `file`), and its post
cannot be entered. The same row said to be recorded with MuW would be taken:
the refusal is of the source."""

from __future__ import annotations

from datetime import timedelta

from fastapi.testclient import TestClient
from test_contest_entries import refused
from test_contest_themes import entered, entering, themed
from test_contests import (
    WallClock,
    client,  # noqa: F401  (the fixtures of the contest's tests)
    database,  # noqa: F401
    expo,  # noqa: F401
    pusher,  # noqa: F401
    signed_up,
    wall,  # noqa: F401
)

from shaperoute_api.contest_entries import NOT_ENTRANT
from shaperoute_api.db import Database
from shaperoute_api.reads import READS_HEADER

KEY = "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed"
# An app that reads a run indoors.
READS = {READS_HEADER: "running,trackless,indoor_run"}


def test_its_post_cannot_enter_the_contest(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = {**signed_up(client, "ada"), **READS}
    contest_id = themed(database, wall)
    wall.t += timedelta(days=1)
    ended = wall.t - timedelta(minutes=1)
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
    answer = entering(client, ada, contest_id, str(drawing.json()["id"]))
    assert refused(answer) == (409, "not_entrant", NOT_ENTRANT)
    assert entered(database) == []
    # The proof that the refusal is of the source: the same row as MuW's.
    with database.connect() as conn:
        conn.execute("UPDATE runs SET source = 'muw'")
    answer = entering(client, ada, contest_id, str(drawing.json()["id"]))
    assert answer.status_code < 300, answer.text
