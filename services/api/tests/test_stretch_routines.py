"""The stretching routines of an account (TASK-466 part EA, ADR-0378), in a
real PostgreSQL: kept with the phone's key, listed in their order, the
latest change wins, dropped; at most twenty of twenty exercises; each held
20, 30, 45 or 60 seconds; exercises the API does not know go through; only
the owner's, gone with the account."""

from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_drawings import (
    _load,
    client,  # noqa: F401  (the fixtures of the drawings' tests)
    database,  # noqa: F401
    other,
    signed_up,
    wall,  # noqa: F401
)

from shaperoute_api.db import Database, migrations
from shaperoute_api.stretch_routines import (
    MAX_ITEMS,
    MAX_ROUTINES,
    StretchRoutineRequestBody,
    StretchRoutinesBody,
)

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "shared-types" / "fixtures"
)
Headers = dict[str, str]
EXAMPLE = json.loads((FIXTURES / "stretch-routines.json").read_text(encoding="utf-8"))
DESK = EXAMPLE["routines"][0]
LONG_RUN = EXAMPLE["routines"][1]


def request(routine: dict[str, Any], **changes: Any) -> dict[str, Any]:
    body = {field: value for field, value in routine.items() if field != "key"}
    return {**body, **changes}


def put(app: TestClient, headers: Headers, key: str, body: dict[str, Any]) -> Any:
    return app.put(f"/me/stretch-routines/{key}", json=body, headers=headers)


def listed(app: TestClient, headers: Headers) -> list[dict[str, Any]]:
    answer = app.get("/me/stretch-routines", headers=headers)
    assert answer.status_code == 200, answer.text
    return [comparable(routine) for routine in answer.json()["routines"]]


def comparable(routine: dict[str, Any]) -> dict[str, Any]:
    """The routine with its moment as an instant, whatever offset it is
    written with."""
    when = datetime.fromisoformat(routine["updated_at"].replace("Z", "+00:00"))
    return {**routine, "updated_at": when}


# --- The contract, without a database ---


def test_the_migration_is_there() -> None:
    assert "0100_stretch_routines.sql" in [path.name for path in migrations()]


def test_the_example_is_the_contract() -> None:
    body = StretchRoutinesBody.model_validate(EXAMPLE)
    assert [routine.key for routine in body.routines] == [DESK["key"], LONG_RUN["key"]]
    assert [comparable(one) for one in body.model_dump(mode="json")["routines"]] == [
        comparable(one) for one in EXAMPLE["routines"]
    ]


@pytest.mark.parametrize("seconds", [20, 30, 45, 60])
def test_an_exercise_is_held_20_30_45_or_60_seconds(seconds: int) -> None:
    items = [{"exercise": "quad", "seconds": seconds}]
    StretchRoutineRequestBody.model_validate(request(DESK, items=items))


@pytest.mark.parametrize(
    "item",
    [
        {"exercise": "quad", "seconds": 25},
        {"exercise": "quad", "seconds": 0},
        {"exercise": "quad", "seconds": "30"},
        {"exercise": "quad"},
        {"seconds": 30},
        {"exercise": "", "seconds": 30},
        {"exercise": "quad stretch", "seconds": 30},
        {"exercise": "q" * 41, "seconds": 30},
        {"exercise": "quad", "seconds": 30, "sides": 2},
    ],
    ids=[
        "25 s",
        "0 s",
        "seconds as text",
        "no seconds",
        "no exercise",
        "empty key",
        "a space",
        "41 letters",
        "a field unknown",
    ],
)
def test_an_exercise_is_a_key_and_its_seconds(item: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        StretchRoutineRequestBody.model_validate(request(DESK, items=[item]))


def test_an_exercise_the_api_does_not_know_goes_through() -> None:
    # The phone's list grows with the app (TASK-520 has 65): a newer app's
    # exercise is kept, an app that does not know it leaves it out.
    items = [{"exercise": "someNewPose_2", "seconds": 30}]
    StretchRoutineRequestBody.model_validate(request(DESK, items=items))


def test_a_routine_has_a_name_and_one_to_twenty_exercises() -> None:
    one = {"exercise": "quad", "seconds": 30}
    StretchRoutineRequestBody.model_validate(request(DESK, items=[one] * MAX_ITEMS))
    for wrong in (
        request(DESK, items=[one] * (MAX_ITEMS + 1)),
        request(DESK, items=[]),
        request(DESK, name=""),
        request(DESK, name="x" * 41),
        request(DESK, position=101),
        request(DESK, updated_at="2026-12-04T08:15:00"),
    ):
        with pytest.raises(ValidationError):
            StretchRoutineRequestBody.model_validate(wrong)


# --- In the database ---


def test_kept_with_its_key_listed_in_order_and_dropped(
    client: TestClient,  # noqa: F811
) -> None:
    me = signed_up(client)
    assert listed(client, me) == []
    long_run = put(client, me, LONG_RUN["key"], request(LONG_RUN))
    assert long_run.status_code == 201, long_run.text
    assert comparable(long_run.json()) == comparable(LONG_RUN)
    assert put(client, me, DESK["key"], request(DESK)).status_code == 201
    # Sent twice it is kept once.
    assert put(client, me, DESK["key"], request(DESK)).status_code == 200
    assert listed(client, me) == [comparable(DESK), comparable(LONG_RUN)]

    # A newer change replaces it; an older one does not.
    newer = request(DESK, name="Desk", updated_at="2026-12-04T10:00:00Z")
    assert put(client, me, DESK["key"], newer).json()["name"] == "Desk"
    older = request(DESK, name="Desk old", updated_at="2026-12-04T07:00:00Z")
    assert put(client, me, DESK["key"], older).json()["name"] == "Desk"

    gone = client.delete(f"/me/stretch-routines/{DESK['key']}", headers=me)
    assert gone.status_code == 204
    # Dropping one that is not there is no error: a phone may ask again.
    again = client.delete(f"/me/stretch-routines/{DESK['key']}", headers=me)
    assert again.status_code == 204
    assert [routine["key"] for routine in listed(client, me)] == [LONG_RUN["key"]]


def test_at_most_twenty_routines(client: TestClient) -> None:  # noqa: F811
    me = signed_up(client)
    for n in range(MAX_ROUTINES):
        assert put(client, me, f"srtn{n:08d}", request(DESK)).status_code == 201
    full = put(client, me, "srtn99999999", request(DESK))
    assert full.status_code == 422
    # One already kept still changes.
    assert put(client, me, "srtn00000000", request(DESK)).status_code == 200


def test_a_key_is_the_phone_s(client: TestClient) -> None:  # noqa: F811
    me = signed_up(client)
    assert put(client, me, "Not-A-Key", request(DESK)).status_code == 422


def test_only_the_owner_s(client: TestClient) -> None:  # noqa: F811
    me = signed_up(client)
    someone = other(client)
    put(client, me, DESK["key"], request(DESK))
    assert listed(client, someone) == []
    # The same key is another routine for another account.
    assert put(client, someone, DESK["key"], request(LONG_RUN)).status_code == 201
    assert listed(client, me)[0]["name"] == DESK["name"]
    assert client.get("/me/stretch-routines").status_code == 401
    assert (
        client.put(
            f"/me/stretch-routines/{DESK['key']}", json=request(DESK)
        ).status_code
        == 401
    )
    assert client.delete(f"/me/stretch-routines/{DESK['key']}").status_code == 401


def test_a_deleted_account_leaves_nothing(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    me = signed_up(client)
    put(client, me, DESK["key"], request(DESK))
    deleted = client.request(
        "DELETE", "/me", json={"password": _load("sign-up-request.json")["password"]},
        headers=me,
    )  # fmt: skip
    assert deleted.status_code == 204, deleted.text
    with database.connect() as conn:
        left = conn.execute("SELECT count(*) AS n FROM stretch_routines").fetchone()
    assert left is not None and left["n"] == 0
