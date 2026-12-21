"""«Remove my tag» (TASK-567 part F1): DELETE /drawings/{id}/tags/me takes
the asker out of the people tagged, the others in their order; nobody is
told, and the author may tag it again."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_drawings import (
    OTHER_KEY,
    client,
    database,
    drawn,
    other,
    public_id,
    saved,
    signed_up,
    third,
    wall,
)
from test_notification_list import no_game_shapes, posted, texts

# The fixtures of test_drawings and test_notification_list, used by name.
__all__ = ["client", "database", "no_game_shapes", "wall"]

MISSING = "3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44"


def tags_of(client: TestClient, reader: dict[str, str], drawing: str) -> list[str]:
    answer = client.get(f"/drawings/{drawing}", headers=reader)
    assert answer.status_code == 200, answer.text
    return [tag["username"] for tag in answer.json()["tags"]]


def untag(client: TestClient, who: dict[str, str] | None, drawing: str) -> Any:
    return client.delete(f"/drawings/{drawing}/tags/me", headers=who or {})


def test_a_member_takes_its_tag_away_and_the_others_stay_in_order(
    client: TestClient,
) -> None:
    me, bob, cleo = signed_up(client), other(client), third(client)
    drawing = posted(client, cleo, tags=[public_id(client, bob), public_id(client, me)])
    assert texts(client, me) == ["third_runner tagged you in a post."]
    assert untag(client, bob, drawing).status_code == 204
    assert tags_of(client, me, drawing) == ["Runner_42"]
    assert texts(client, me) == ["third_runner tagged you in a post."]
    assert untag(client, me, drawing).status_code == 204
    assert tags_of(client, cleo, drawing) == []
    # The notification of the tag is gone with it.
    assert texts(client, me) == []
    # Again, or by someone never tagged: nothing changes.
    assert untag(client, me, drawing).status_code == 204
    assert untag(client, cleo, drawing).status_code == 204


def test_the_author_may_tag_it_again(client: TestClient) -> None:
    me, cleo = signed_up(client), third(client)
    drawing = posted(client, cleo, tags=[public_id(client, me)])
    untag(client, me, drawing)
    drawn(client, cleo, tags=[public_id(client, me)])
    assert tags_of(client, me, drawing) == ["Runner_42"]
    assert texts(client, me) == ["third_runner tagged you in a post."]


@pytest.mark.parametrize("visibility", ["only_me", "blocked", "missing"])
def test_a_drawing_not_seen_answers_404(client: TestClient, visibility: str) -> None:
    me, cleo = signed_up(client), third(client)
    saved(client, cleo, OTHER_KEY)
    drawing = str(drawn(client, cleo, OTHER_KEY, tags=[public_id(client, me)])["id"])
    if visibility == "only_me":
        drawn(client, cleo, OTHER_KEY, visibility="only_me")
    elif visibility == "blocked":
        client.put(f"/users/{public_id(client, me)}/block", headers=cleo)
    else:
        drawing = MISSING
    answer = untag(client, me, drawing)
    assert answer.status_code == 404, answer.text
    assert untag(client, me, "not-an-id").status_code == 404


def test_without_a_session_401(client: TestClient) -> None:
    me, cleo = signed_up(client), third(client)
    drawing = posted(client, cleo, tags=[public_id(client, me)])
    assert untag(client, None, drawing).status_code == 401
