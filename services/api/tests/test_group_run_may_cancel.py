"""The detail of a group run, lighter (TASK-543 part C, ADR-0429): `faces`
are the first FACES of `people`, read once; `may_cancel` says whether who
asks would cancel it now, as DELETE /group-runs/{id} decides: the organiser,
or the admin or a co-admin of the group of an outing, before the start, not
cancelled already. In a real PostgreSQL, with Expo faked."""

from __future__ import annotations

from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from test_group_outings import (  # noqa: F401  (the fixtures of the outings' tests)
    client,
    database,
    detail_of,
    expo,
    group_of,
    member_of,
    outing,
    user,
    wall,
)
from test_group_runs import DAY, MINUTE, NOW, Headers, WallClock, going, public_id
from test_group_runs import made as group_run

from shaperoute_api.group_runs import FACES, FIRST_PEOPLE, GroupRunDetailBody

# A statement of PEOPLE_SQL: who goes, read.
WHO_GOES = "FROM group_run_going gg JOIN group_runs g"


def may_cancel(app: TestClient, who: Headers, outing_id: str) -> bool:
    return bool(detail_of(app, who, outing_id)["may_cancel"])


def coadmin(app: TestClient, admin: Headers, group_id: str, who: Headers) -> None:
    answer = app.put(
        f"/groups/{group_id}/members/{public_id(app, who)}/role",
        json={"role": "coadmin"},
        headers=admin,
    )
    assert answer.status_code == 204, answer.text


def test_the_field_is_new_and_false_by_default() -> None:
    assert GroupRunDetailBody.model_fields["may_cancel"].default is False
    assert FACES <= FIRST_PEOPLE


def test_who_may_cancel_an_outing_is_who_cancels_it(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bea, cleo, dan, eve = (
        user(client, n) for n in ("ada", "bea", "cleo", "dan", "eve")
    )
    group_id = group_of(client, ada)
    for who in (bea, cleo, dan, eve):
        member_of(client, ada, group_id, who)
    coadmin(client, ada, group_id, dan)
    made = outing(client, bea, group_id)
    going(client, cleo, made["id"])
    expected = {"ada": True, "bea": True, "dan": True, "cleo": False, "eve": False}
    who = {"ada": ada, "bea": bea, "cleo": cleo, "dan": dan, "eve": eve}
    assert {n: may_cancel(client, h, made["id"]) for n, h in who.items()} == expected
    # The same answer as the cancel itself: those who may not get 404.
    for name in ("cleo", "eve"):
        answer = client.delete(f"/group-runs/{made['id']}", headers=who[name])
        assert answer.status_code == 404, answer.text
    # The answer of the creation says it to the organiser at once.
    assert outing(client, bea, group_id, title="Another")["may_cancel"] is True
    # Once cancelled, nobody may cancel it again.
    assert client.delete(f"/group-runs/{made['id']}", headers=ada).status_code == 204
    assert not any(may_cancel(client, h, made["id"]) for h in who.values())


def test_nobody_may_cancel_once_started(
    client: TestClient, wall: WallClock  # noqa: F811
) -> None:
    ada, bea = user(client, "ada"), user(client, "bea")
    group_id = group_of(client, ada)
    member_of(client, ada, group_id, bea)
    made = outing(client, bea, group_id)
    wall.t = NOW + DAY - MINUTE
    assert may_cancel(client, bea, made["id"]) and may_cancel(client, ada, made["id"])
    wall.t = NOW + DAY
    assert not may_cancel(client, bea, made["id"])
    assert not may_cancel(client, ada, made["id"])
    answer = client.delete(f"/group-runs/{made['id']}", headers=bea)
    assert answer.status_code == 422, answer.text


def test_a_group_run_without_a_group_is_its_organiser_s_only(
    client: TestClient,  # noqa: F811
) -> None:
    ada, dan = user(client, "ada"), user(client, "dan")
    group_of(client, dan)  # dan is the admin of a group, not of this run
    run = group_run(client, ada)
    assert run["may_cancel"] is True
    assert may_cancel(client, ada, run["id"])
    assert not may_cancel(client, dan, run["id"])


@pytest.mark.parametrize("others", [0, 1, 2, 5])
def test_the_faces_are_the_first_who_go(
    client: TestClient, others: int  # noqa: F811
) -> None:
    ada = user(client, "ada")
    group_id = group_of(client, ada, access="public")
    made = outing(client, ada, group_id)
    for n in range(others):
        runner = user(client, f"runner{n}")
        member_of(client, ada, group_id, runner)
        going(client, runner, made["id"])
    whole = detail_of(client, ada, made["id"])
    assert whole["faces"] == whole["people"][:FACES]
    assert whole["going"] == others + 1 == len(whole["people"])
    assert whole["organiser"] == whole["people"][0]


def test_who_goes_is_read_twice_for_the_detail(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    ada, bea = user(client, "ada"), user(client, "bea")
    group_id = group_of(client, ada, access="public")
    member_of(client, ada, group_id, bea)
    made = outing(client, ada, group_id)
    going(client, bea, made["id"])
    statements: list[str] = []
    run = psycopg.Connection.execute

    def counted(self: Any, query: Any, *args: Any, **kwargs: Any) -> Any:
        statements.append(str(query))
        return run(self, query, *args, **kwargs)

    with monkeypatch.context() as patch:
        patch.setattr(psycopg.Connection, "execute", counted)
        detail_of(client, ada, made["id"])
    # The page and its total; the faces are the page's first.
    assert len([s for s in statements if WHO_GOES in s]) == 2
