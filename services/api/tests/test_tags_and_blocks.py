"""Tags and blocks (TASK-567 part A): nobody is tagged across a block, a
block takes away the tags between the two, and a post never lists, to
anybody, a member kept apart from its owner, nor to its reader one kept
apart from the reader."""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient
from test_together import (
    _load,
    client,
    database,
    drawn,
    follows,
    names,
    public_id,
    recorded,
    signed_up,
    together,
)

from shaperoute_api.db import Database

# The fixtures of test_together, used here by name.
__all__ = ["client", "database"]


def block(client: TestClient, who: dict[str, str], whom: dict[str, str]) -> None:
    answer = client.put(f"/users/{public_id(client, whom)}/block", headers=who)
    assert answer.status_code == 204, answer.text


def unblock(client: TestClient, who: dict[str, str], whom: dict[str, str]) -> None:
    answer = client.delete(f"/users/{public_id(client, whom)}/block", headers=who)
    assert answer.status_code == 204, answer.text


def tagged_in(client: TestClient, reader: dict[str, str], drawing: str) -> list[str]:
    answer = client.get(f"/drawings/{drawing}", headers=reader)
    assert answer.status_code == 200, answer.text
    return [tag["username"] for tag in answer.json()["tags"]]


def my_tags(client: TestClient, author: dict[str, str], key: str) -> list[str]:
    answer = client.get(f"/me/activities/{key}/drawing", headers=author)
    assert answer.status_code == 200, answer.text
    return [tag["username"] for tag in answer.json()["tags"]]


def run_post(
    client: TestClient, author: dict[str, str], key: str, *tagged: dict[str, str]
) -> str:
    recorded(client, author, key)
    return drawn(client, author, key, tags=[public_id(client, t) for t in tagged])


def test_who_blocked_the_author_is_left_out_of_the_tags(client: TestClient) -> None:
    author = signed_up(client, "author_runner")
    anna = signed_up(client, "anna_runner")
    bruno = signed_up(client, "bruno_runner")
    carla = signed_up(client, "carla_runner")
    block(client, bruno, author)
    run_post(client, author, "authorrun1", anna, bruno, carla)
    assert my_tags(client, author, "authorrun1") == ["anna_runner", "carla_runner"]
    # Blocked by the author: the same.
    dario = signed_up(client, "dario_runner")
    block(client, author, dario)
    drawn(
        client,
        author,
        "authorrun1",
        tags=[public_id(client, dario), public_id(client, anna)],
    )
    assert my_tags(client, author, "authorrun1") == ["anna_runner"]


def test_a_post_of_photos_leaves_them_out_too(client: TestClient) -> None:
    author = signed_up(client, "author_runner")
    anna = signed_up(client, "anna_runner")
    bruno = signed_up(client, "bruno_runner")
    block(client, bruno, author)
    body = {
        **_load("photo-post-request.json"),
        "tags": [public_id(client, bruno), public_id(client, anna)],
    }
    answer = client.put("/me/photo-posts/authorlake1", json=body, headers=author)
    assert answer.status_code in (200, 201), answer.text
    assert [t["username"] for t in answer.json()["tags"]] == ["anna_runner"]


def test_a_block_takes_the_tags_away_either_way(
    client: TestClient, database: Database
) -> None:
    author = signed_up(client, "author_runner")
    anna = signed_up(client, "anna_runner")
    carla = signed_up(client, "carla_runner")
    run_post(client, author, "authorrun1", anna, carla)
    # Anna's post tags the author.
    run_post(client, anna, "annarun1", author)
    block(client, anna, author)
    with database.connect() as conn:
        rows = conn.execute(
            "SELECT u.username FROM drawing_tags t JOIN users u ON u.id = t.user_id"
            " ORDER BY u.username"
        ).fetchall()
    assert [row["username"] for row in rows] == ["carla_runner"]
    assert my_tags(client, author, "authorrun1") == ["carla_runner"]
    # An unblock does not bring them back.
    unblock(client, anna, author)
    assert my_tags(client, author, "authorrun1") == ["carla_runner"]
    assert my_tags(client, anna, "annarun1") == []


def test_a_tag_written_before_the_block_rule_is_shown_to_nobody(
    client: TestClient, database: Database
) -> None:
    author = signed_up(client, "author_runner")
    anna = signed_up(client, "anna_runner")
    carla = signed_up(client, "carla_runner")
    reader = signed_up(client, "reader_runner")
    drawing = run_post(client, author, "authorrun1", anna, carla)
    block(client, anna, author)
    # A row as part A found them: written before blocks took tags away.
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO drawing_tags (drawing_id, user_id, position)"
            " SELECT %s, id, 3 FROM users WHERE username = 'anna_runner'",
            (drawing,),
        )
    for who in (author, carla, reader):
        assert tagged_in(client, who, drawing) == ["carla_runner"]
    assert my_tags(client, author, "authorrun1") == ["carla_runner"]


def test_a_reader_does_not_see_who_it_is_kept_apart_from(client: TestClient) -> None:
    author = signed_up(client, "author_runner")
    anna = signed_up(client, "anna_runner")
    carla = signed_up(client, "carla_runner")
    reader = signed_up(client, "reader_runner")
    other = signed_up(client, "other_runner")
    drawing = run_post(client, author, "authorrun1", anna, carla)
    block(client, reader, anna)
    assert tagged_in(client, reader, drawing) == ["carla_runner"]
    assert tagged_in(client, other, drawing) == ["anna_runner", "carla_runner"]
    # The search, too, reads the tags as its reader sees them.
    found: Any = client.get("/search/drawings?q=Sunday", headers=reader).json()
    (seen,) = [d for d in found["posts"] if d["id"] == drawing]
    assert [t["username"] for t in seen["tags"]] == ["carla_runner"]
    # And the profile of the author.
    page = client.get(f"/users/{public_id(client, author)}/drawings", headers=reader)
    assert [t["username"] for t in page.json()["drawings"][0]["tags"]] == [
        "carla_runner"
    ]


def test_together_gives_no_track_across_a_block(client: TestClient) -> None:
    author = signed_up(client, "author_runner")
    anna = signed_up(client, "anna_runner")
    recorded(client, anna, "annarun1")
    drawn(client, anna, "annarun1")
    follows(client, author, anna)
    drawing = run_post(client, author, "authorrun1", anna)
    assert names(together(client, author, drawing)) == ["author_runner", "anna_runner"]
    block(client, anna, author)
    assert names(together(client, author, drawing)) == ["author_runner"]
