"""GET /groups/{id}/photo (TASK-543 part A, ADR-0429): the small square
photo of a group as a JPEG, kept a day by the phone, to who sees the group;
404 without a photo, for a group it does not see (invite only, a block with
the admin) and for an id that is not there, as one; 401 without a session.
In a real PostgreSQL."""

from __future__ import annotations

import io
from typing import Any
from uuid import uuid4

from fastapi.testclient import TestClient
from PIL import Image
from test_comment_author_photos import jpeg
from test_group_chat import (  # noqa: F401  (the fixtures of the chat's tests)
    client,
    database,
    expo,
    joins,
    made,
    media,
    wall,
)
from test_group_runs import block, signed_up
from test_messages import Headers

from shaperoute_api.avatars import CACHE_CONTROL
from shaperoute_api.follows import SMALL_PHOTO_SIDE
from shaperoute_api.groups import GROUP_PHOTO_CACHE, NO_GROUP_PHOTO


def with_photo(app: TestClient, admin: Headers, access: str = "public") -> str:
    group = made(app, admin, access)
    answer = app.put(f"/groups/{group}/photo", json={"image": jpeg(120)}, headers=admin)
    assert answer.status_code == 200, answer.text
    return group


def photo(app: TestClient, who: Headers, group: str) -> Any:
    return app.get(f"/groups/{group}/photo", headers=who)


def test_a_member_and_one_who_sees_the_group_read_the_photo(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob, cleo = (signed_up(client, n) for n in ("ada", "bob", "cleo"))
    group = with_photo(client, ada)
    joins(client, bob, group)
    for who in (ada, bob, cleo):  # the admin, a member, one from outside
        answer = photo(client, who, group)
        assert answer.status_code == 200, answer.text
        assert answer.headers["content-type"] == "image/jpeg"
        assert answer.headers["cache-control"] == CACHE_CONTROL
        picture = Image.open(io.BytesIO(answer.content))
        assert picture.format == "JPEG"
        assert picture.size == (SMALL_PHOTO_SIDE, SMALL_PHOTO_SIDE)
    assert GROUP_PHOTO_CACHE == CACHE_CONTROL


def test_404_without_a_photo_for_a_group_unseen_and_for_none(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob, dan = (signed_up(client, n) for n in ("ada", "bob", "dan"))
    bare = made(client, ada)
    secret = with_photo(client, ada, access="invite")
    public = with_photo(client, ada)
    block(client, ada, dan)
    for who, group in (
        (bob, bare),  # no photo
        (bob, secret),  # invite only, not invited
        (dan, public),  # a block with the admin
        (bob, str(uuid4())),  # not there
    ):
        answer = photo(client, who, group)
        assert answer.status_code == 404, answer.text
        assert answer.json()["error"]["message"] == NO_GROUP_PHOTO
    # The admin of the secret group reads it.
    assert photo(client, ada, secret).status_code == 200


def test_401_without_a_session(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client, "ada")
    group = with_photo(client, ada)
    assert client.get(f"/groups/{group}/photo").status_code == 401


def test_a_photo_removed_is_gone(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client, "ada")
    group = with_photo(client, ada)
    assert client.delete(f"/groups/{group}/photo", headers=ada).status_code == 204
    assert photo(client, ada, group).status_code == 404
