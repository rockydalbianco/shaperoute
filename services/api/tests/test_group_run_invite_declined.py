"""«Not going» of who was invited to an outing (TASK-592 part E4c, ADR-0456,
the user's choice 27), in a real PostgreSQL: the outing leaves its Feed and
nothing else; «I'm going» brings it back; only its own invitation changes,
nobody is told, and the rules on who sees an outing come first."""

from __future__ import annotations

import contextlib
import shutil
import threading
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_group_run_invites import (  # noqa: F401  (fixtures)
    card,
    client,
    database,
    expo,
    feed,
    invite,
    invited,
    on_profile,
    user,
    wall,
)
from test_group_runs import (
    DAY,
    MILAN,
    NOW,
    Headers,
    block,
    detail,
    error,
    follows,
    going,
    names,
    public_id,
    rows,
)
from test_push import FakeExpo

from shaperoute_api.db import Database, migrations
from shaperoute_api.group_runs import CANCELLED, GroupRuns

MIGRATION = "0136_group_run_invite_declined.sql"


def not_going(client: TestClient, who: Headers, outing_id: str) -> None:  # noqa: F811
    answer = client.delete(f"/group-runs/{outing_id}/going", headers=who)
    assert answer.status_code == 204, answer.text


def declined(database: Database) -> list[bool]:  # noqa: F811
    sql = "SELECT declined_at IS NOT NULL AS no FROM group_run_invites ORDER BY user_id"
    return [row["no"] for row in rows(database, sql)]


@pytest.mark.parametrize("follower", [True, False])
def test_the_outing_leaves_the_feed_and_nothing_else(
    client: TestClient, follower: bool  # noqa: F811
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)["id"]
    if not follower:
        path = f"/users/{public_id(client, ada)}/follow"
        assert client.delete(path, headers=bob).is_success
    assert detail(client, bob, outing)["my_invite"] == "waiting"
    not_going(client, bob, outing)
    # Neither near the meeting point nor far from it.
    assert feed(client, bob) == feed(client, bob, MILAN) == []
    assert detail(client, bob, outing)["my_invite"] == "not_going"
    assert on_profile(client, bob, ada) == [outing]
    assert card(client, bob, ada)["i_am_going"] is False
    not_going(client, bob, outing)
    assert feed(client, bob) == []
    # Thinking again.
    going(client, bob, outing)
    assert feed(client, bob, MILAN) == [outing]
    assert detail(client, bob, outing)["my_invite"] is None
    not_going(client, bob, outing)
    assert feed(client, bob) == []
    assert names(detail(client, ada, outing)["people"]) == ["ada"]


def test_only_ones_own_invitation_changes_and_nobody_is_told(
    client: TestClient, database: Database, expo: FakeExpo  # noqa: F811
) -> None:
    ada = user(client, "ada", push=True)
    bob, fan, stranger = (user(client, n) for n in ("bob", "fan", "stranger"))
    follows(client, bob, ada)
    follows(client, fan, ada)
    outing = invited(client, ada, bob)["id"]
    expo.sent.clear()
    # Who follows and was not invited: as before, and nothing of an invitation.
    not_going(client, fan, outing)
    assert feed(client, fan) == [outing]
    assert declined(database) == [False]
    for who in (ada, fan):
        assert detail(client, who, outing)["my_invite"] is None
    # Who does not see it learns nothing: as an outing that is not there.
    path = "/group-runs/{}/going"
    nothing = client.delete(path.format(outing[:-4] + "0000"), headers=stranger)
    refused = client.delete(path.format(outing), headers=stranger)
    assert (refused.status_code, refused.json()) == (404, nothing.json())
    not_going(client, bob, outing)
    assert declined(database) == [True]
    assert feed(client, ada) == [outing] and feed(client, fan) == [outing]
    for who in (ada, fan):
        assert detail(client, who, outing)["my_invite"] is None
    assert expo.sent == []


def test_the_same_invitation_again_stays_declined(
    client: TestClient, expo: FakeExpo  # noqa: F811
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob", push=True)
    follows(client, bob, ada)
    outing = invited(client, ada, bob)["id"]
    not_going(client, bob, outing)
    expo.sent.clear()
    assert invited(client, ada, bob)["id"] == outing
    assert feed(client, bob) == [] and expo.sent == []
    # Another outing is another question.
    other = invited(client, ada, bob, starts_at=(NOW + 2 * DAY).isoformat())["id"]
    assert feed(client, bob) == [other]


def test_what_hides_an_outing_comes_first(
    client: TestClient, database: Database  # noqa: F811
) -> None:
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing, cancelled = (invited(client, ada, bob, title=t)["id"] for t in ("A", "B"))
    not_going(client, bob, cancelled)
    assert client.delete(f"/group-runs/{cancelled}", headers=ada).is_success
    for method in ("PUT", "DELETE"):
        path = f"/group-runs/{cancelled}/going"
        answer = client.request(method, path, headers=bob)
        assert error(answer, 422) == CANCELLED
    assert feed(client, bob) == [outing]
    not_going(client, bob, outing)
    block(client, ada, bob)
    for method in ("PUT", "DELETE"):
        path = f"/group-runs/{outing}/going"
        assert client.request(method, path, headers=bob).status_code == 404
    assert client.get(f"/group-runs/{outing}", headers=bob).status_code == 404
    # Neither the answer nor the invitation is there after an unblock.
    path = f"/users/{public_id(client, bob)}/block"
    assert client.delete(path, headers=ada).is_success
    assert declined(database) == []
    assert client.get(f"/group-runs/{outing}", headers=bob).status_code == 404


@pytest.mark.parametrize("first", ["go", "not_go"])
def test_of_two_answers_at_once_the_last_holds(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    first: str,
) -> None:
    """The first answer, its invitation written, waits for the second to come
    that far too. It cannot: the row is held. So the second is written whole
    after the first, never half of each."""
    ada, bob = user(client, "ada"), user(client, "bob")
    follows(client, bob, ada)
    outing = invited(client, ada, bob)["id"]
    if first == "go":
        not_going(client, bob, outing)
    else:
        going(client, bob, outing)
    written, both = threading.Event(), threading.Barrier(2)
    answer = GroupRuns._answer_invite

    def answer_then_wait(*args: Any) -> None:
        answer(*args)
        written.set()
        with contextlib.suppress(threading.BrokenBarrierError):
            both.wait(timeout=2)

    monkeypatch.setattr(GroupRuns, "_answer_invite", staticmethod(answer_then_wait))
    codes: list[int] = []

    def ask(method: str) -> None:
        path = f"/group-runs/{outing}/going"
        codes.append(client.request(method, path, headers=bob).status_code)

    methods = ("PUT", "DELETE") if first == "go" else ("DELETE", "PUT")
    threads = [threading.Thread(target=ask, args=(method,)) for method in methods]
    threads[0].start()
    assert written.wait(timeout=20)
    threads[1].start()
    for thread in threads:
        thread.join()
    assert codes == [204, 204]
    goes = first == "not_go"
    assert declined(database) == [not goes]
    assert (names(detail(client, ada, outing)["people"]) == ["ada", "bob"]) == goes
    assert (feed(client, bob) == [outing]) == goes


def test_an_invitation_of_before_is_not_declined(
    database_url: str, tmp_path: Path
) -> None:
    for path in migrations():
        if path.name < MIGRATION:
            shutil.copy(path, tmp_path)
    before = Database(database_url)
    before.migrate(tmp_path)
    with before.connect() as conn:
        conn.execute(
            "INSERT INTO users (email, password_hash, username, confirmed_16_at,"
            " created_at) VALUES ('ada@example.com', 'x', 'ada', %s, %s)",
            (NOW, NOW),
        )
        conn.execute(
            "INSERT INTO group_runs (owner_id, title, starts_at, visibility,"
            " activity, city, start, created_at, updated_at) SELECT id, 'Walk', %s,"
            " 'followers', 'hiking', '', 'POINT(11.3 46)', %s, %s FROM users",
            (NOW, NOW, NOW),
        )
        conn.execute(
            "INSERT INTO group_run_invites (group_run_id, user_id, created_at)"
            " SELECT g.id, g.owner_id, %s FROM group_runs g",
            (NOW,),
        )
    assert before.migrate()[0] == MIGRATION.removesuffix(".sql")
    assert declined(before) == [False]
