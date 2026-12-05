"""A stretching routine as a post (TASK-466 part EA, ADR-0378), in a real
PostgreSQL: a drawing without a run that carries a copy of the routine,
published as it is made; the copy kept as it was posted; seen as any post by
who may see it, and only by an app that reads `routines`; never reached by
the routes of the posts of photos, of a night or of a plan, nor they by its.
An app of before reads every drawing as it did, without `routine`. The app
and the helpers are test_photo_posts.py's."""

from __future__ import annotations

import copy
from datetime import timedelta
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from test_photo_posts import (
    PHOTO,
    TODAY_APP,
    Headers,
    _load,
    client,  # noqa: F401 (the fixtures of test_photo_posts.py)
    database,  # noqa: F401 (the fixtures of test_photo_posts.py)
    drawing_rows,
    expo,  # noqa: F401 (the fixtures of test_photo_posts.py)
    feed_ids,
    posted,
    public_id,
    wall,  # noqa: F401 (the fixtures of test_photo_posts.py)
)
from test_photo_posts import (
    THIS_APP as PHOTOS_APP,
)
from test_photo_posts import (
    kept as photo_post_kept,
)
from test_photo_posts_seen import followed
from test_plan_posts import published as plan_published
from test_push import signed_up
from test_strava import WallClock

from shaperoute_api.db import Database, migrations
from shaperoute_api.drawings import DrawingBody, DrawingDetailBody
from shaperoute_api.feed import FeedPostBody
from shaperoute_api.reads import READS_HEADER
from shaperoute_api.routine_posts import MyRoutinePostBody, RoutinePostRequestBody

KEY = "rp7k2m9q4x1c"
ROUTINES_APP = f"{TODAY_APP},routines"
SLEEP_APP = f"{TODAY_APP},sleep"
PLANS_APP = f"{TODAY_APP},plans"
# What the app of today says (reads.json): every kind but the routines,
# which it reads from part EB on.
EVERYTHING_BUT_ROUTINES = f"{PHOTOS_APP},sleep,plans"


def routines_app(headers: Headers) -> Headers:
    """The headers of an app that reads the stretching routines posted."""
    return {**headers, READS_HEADER: ROUTINES_APP}


def request(**changes: Any) -> dict[str, Any]:
    return {**copy.deepcopy(_load("routine-post-request.json")), **changes}


def routine(**changes: Any) -> dict[str, Any]:
    return {**request()["routine"], **changes}


def published(
    client: TestClient,  # noqa: F811
    me: Headers,
    key: str = KEY,
    **changes: Any,
) -> dict[str, Any]:
    answer = client.put(f"/me/routine-posts/{key}", json=request(**changes), headers=me)
    assert answer.status_code == 200, answer.text
    return dict(answer.json())


def seen(client: TestClient, me: Headers, post_id: str) -> bool:  # noqa: F811
    answer = client.get(f"/drawings/{post_id}", headers=routines_app(me))
    return answer.status_code == 200


# --- The bodies ---


def test_the_migration_is_there() -> None:
    assert "0100_stretch_routines.sql" in [path.name for path in migrations()]


def test_the_examples_are_the_bodies() -> None:
    asked = RoutinePostRequestBody(**_load("routine-post-request.json"))
    assert asked.visibility == "everyone"
    assert asked.routine.model_dump(mode="json") == request()["routine"]
    mine = MyRoutinePostBody(**_load("my-routine-post.json"))
    assert mine.model_dump(mode="json") == _load("my-routine-post.json")
    assert mine.routine == request()["routine"]
    # The routine posted is the routine kept, without its key, place and time.
    kept = _load("stretch-routines.json")["routines"][1]
    assert {"name": kept["name"], "items": kept["items"]} == request()["routine"]


@pytest.mark.parametrize("visibility", ["only_me", "nobody", None])
def test_only_everyone_or_the_followers_see_one(visibility: str | None) -> None:
    body = request(visibility=visibility)
    if visibility is None:
        del body["visibility"]
    with pytest.raises(ValidationError):
        RoutinePostRequestBody(**body)


def test_a_routine_is_needed_and_checked_as_a_routine_s() -> None:
    body = request()
    del body["routine"]
    with pytest.raises(ValidationError):
        RoutinePostRequestBody(**body)
    for wrong in (
        routine(items=[]),
        routine(items=[{"exercise": "quad", "seconds": 25}]),
        routine(name=""),
        # Never what is its owner's own: its key, place and time.
        routine(key="sr9p3n6w2d5h"),
        routine(updated_at="2026-12-03T19:40:00Z"),
    ):
        with pytest.raises(ValidationError):
            RoutinePostRequestBody(**request(routine=wrong))


# --- What an app of before reads ---


@pytest.mark.parametrize(
    ("name", "model"),
    [
        ("drawing-details.json", DrawingDetailBody),
        ("drawings-details.json", DrawingBody),
        ("feed.json", FeedPostBody),
    ],
)
def test_a_body_written_before_the_routines_is_still_one(
    name: str, model: type[DrawingBody]
) -> None:
    # Written before TASK-466 part E, without `routine`: still a body, with
    # no routine. An app of before never asks for it.
    example = _load(name)
    for one in example.get("posts", example.get("drawings", [example])):
        assert "routine" not in one
        assert model.model_validate(one).routine is None


@pytest.mark.parametrize("reads", [None, TODAY_APP, EVERYTHING_BUT_ROUTINES])
def test_an_app_of_before_reads_every_other_post_as_it_did(
    client: TestClient,  # noqa: F811
    reads: str | None,
) -> None:
    # With a routine posted among them, an app that does not say `routines`
    # gets the posts it got before, none of them a routine, and the field
    # always null: what it does not know it leaves unread.
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    published(client, ada)
    photos_id = posted(client, ada, key="photos000001")
    plan_id = plan_published(client, ada, key="plan00000001")["id"]
    headers = bob if reads is None else {**bob, READS_HEADER: reads}
    answer = client.get("/feed", params={"filter": "all"}, headers=headers)
    posts = answer.json()["posts"]
    shown = [post["id"] for post in posts]
    expected = {
        None: [],
        TODAY_APP: [],
        EVERYTHING_BUT_ROUTINES: [plan_id, photos_id],
    }[reads]
    assert sorted(shown) == sorted(expected)
    for post in posts:
        assert post["source"] != "routine" and post["routine"] is None


# --- Made, changed, deleted ---


def test_a_post_is_made_once_and_published_at_once(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    first = published(client, ada)
    assert first["key"] == KEY
    assert first["routine"] == request()["routine"]
    assert first["visibility"] == "everyone"
    assert first["description"] == request()["description"]
    assert first["published_at"] is not None
    assert client.get(f"/me/routine-posts/{KEY}", headers=ada).json() == first
    (row,) = drawing_rows(database)
    assert row["run_id"] is None and row["trackless"] is True

    # Sent again, the same post: its line and who sees it change, the routine
    # stays as it was posted, and it is not published again.
    wall.t += timedelta(hours=1)
    again = published(
        client,
        ada,
        visibility="followers",
        description="Now every day.",
        routine=routine(name="Changed"),
    )
    assert again["id"] == first["id"]
    assert again["published_at"] == first["published_at"]
    assert (again["visibility"], again["description"]) == (
        "followers",
        "Now every day.",
    )
    assert again["routine"] == first["routine"]


def test_its_line_is_checked_as_a_drawing_s(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client, "ada")
    too_long = client.put(
        f"/me/routine-posts/{KEY}", json=request(description="x" * 501), headers=ada
    )
    assert too_long.status_code == 422
    empty = published(client, ada, description="   ")
    assert empty["description"] is None


def test_deleted_it_is_gone(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    published(client, ada)
    for _ in range(2):
        assert client.delete(f"/me/routine-posts/{KEY}", headers=ada).status_code == 204
    assert drawing_rows(database) == []
    assert client.get(f"/me/routine-posts/{KEY}", headers=ada).status_code == 404


def test_each_account_has_its_own_keys(client: TestClient) -> None:  # noqa: F811
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    assert published(client, ada)["id"] != published(client, bob)["id"]


def test_a_deleted_account_leaves_nothing(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    published(client, ada)
    deleted = client.request(
        "DELETE", "/me", json={"password": _load("sign-up-request.json")["password"]},
        headers=ada,
    )  # fmt: skip
    assert deleted.status_code == 204, deleted.text
    assert drawing_rows(database) == []


def test_it_is_not_an_activity(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client, "ada")
    published(client, ada)
    activities = client.get("/me/activities", headers=routines_app(ada)).json()
    assert activities["activities"] == []
    assert client.get(f"/me/activities/{KEY}", headers=ada).status_code == 404


def test_every_request_needs_a_token(client: TestClient) -> None:  # noqa: F811
    assert client.get(f"/me/routine-posts/{KEY}").status_code == 401
    assert client.put(f"/me/routine-posts/{KEY}", json=request()).status_code == 401
    assert client.delete(f"/me/routine-posts/{KEY}").status_code == 401


# --- The other posts without a run ---


def test_a_post_of_photos_with_its_key_is_not_turned_into_one(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    photos = photo_post_kept(client, ada, key=KEY)
    answer = client.put(f"/me/routine-posts/{KEY}", json=request(), headers=ada)
    assert answer.status_code == 409
    assert client.get(f"/me/routine-posts/{KEY}", headers=ada).status_code == 404
    still = client.get(f"/me/photo-posts/{KEY}", headers=ada)
    assert still.status_code == 200 and still.json()["id"] == photos["id"]
    assert len(drawing_rows(database)) == 1


def test_the_routes_of_the_photos_never_reach_it(
    client: TestClient,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    post = published(client, ada)
    assert client.get(f"/me/photo-posts/{KEY}", headers=ada).status_code == 404
    assert client.get("/me/photo-posts", headers=ada).json()["photo_posts"] == []
    changed = client.put(
        f"/me/photo-posts/{KEY}", json=_load("photo-post-request.json"), headers=ada
    )
    assert changed.status_code == 409
    photo = client.put(f"/me/photo-posts/{KEY}/photos/1", json=PHOTO, headers=ada)
    assert photo.status_code == 404
    assert client.delete(f"/me/photo-posts/{KEY}", headers=ada).status_code == 204
    assert client.get(f"/me/routine-posts/{KEY}", headers=ada).json() == post


def test_the_post_of_a_night_is_not_reached_either(
    client: TestClient,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    night = client.put(
        "/me/sleep-posts/2026-09-21",
        json={**_load("sleep-post-request.json")},
        headers=ada,
    )
    assert night.status_code == 200, night.text
    answer = client.put("/me/routine-posts/sleep20260921", json=request(), headers=ada)
    assert answer.status_code == 409
    assert client.get("/me/sleep-posts/2026-09-21", headers=ada).status_code == 200


# --- Who reads it, and what ---


def test_it_is_answered_as_a_drawing_with_its_routine(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)["id"]
    one = client.get(f"/drawings/{post_id}", headers=routines_app(bob)).json()
    assert one["source"] == "routine"
    assert one["routine"] == request()["routine"]
    assert one["plan"] is None
    assert one["description"] == request()["description"]
    assert one["activity"] is None and one["title"] is None
    assert (one["distance_m"], one["duration_s"]) == (0, 0)
    assert one["started_at"] == one["published_at"]
    assert one["track"] == [] and one["photos"] == []
    assert one["linkable"] is False and one["sleep"] is None
    assert one["author"]["username"] == "ada"
    (post,) = client.get("/feed", headers=routines_app(bob)).json()["posts"]
    assert (post["id"], post["source"]) == (post_id, "routine")
    assert post["routine"] == request()["routine"]
    profile = client.get(
        f"/users/{public_id(client, ada)}/drawings", headers=routines_app(bob)
    ).json()
    assert [drawing["id"] for drawing in profile["drawings"]] == [post_id]


def test_the_other_posts_have_no_routine(client: TestClient) -> None:  # noqa: F811
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    photos_id = posted(client, ada, key="photos000001")
    both = {**bob, READS_HEADER: f"{PHOTOS_APP},routines"}
    one = client.get(f"/drawings/{photos_id}", headers=both).json()
    assert (one["source"], one["routine"]) == ("photos", None)


@pytest.mark.parametrize("reads", [None, TODAY_APP, PHOTOS_APP, SLEEP_APP, PLANS_APP])
def test_an_app_that_does_not_read_routines_never_receives_it(
    client: TestClient,  # noqa: F811
    reads: str | None,
) -> None:
    # The app of before the header, today's, the one of the posts of photos
    # only, the one of the nights and the one of the plans: to each the post
    # is not there, its author's too.
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)["id"]
    for me in (ada, bob):
        headers = me if reads is None else {**me, READS_HEADER: reads}
        assert client.get(f"/drawings/{post_id}", headers=headers).status_code == 404
        assert feed_ids(client, headers, filter="all") == []
        profile = client.get(
            f"/users/{public_id(client, ada)}/drawings", headers=headers
        ).json()
        assert profile["drawings"] == []


def test_an_app_of_both_reads_both(client: TestClient) -> None:  # noqa: F811
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    routine_id = published(client, ada)["id"]
    photos_id = posted(client, ada, key="photos000001")
    both = {**bob, READS_HEADER: f"{PHOTOS_APP},routines"}
    assert sorted(feed_ids(client, both, filter="all")) == sorted(
        [routine_id, photos_id]
    )
    # The app of the photos alone gets only the photos; the one of the
    # routines alone only the routine.
    photos_only = {**bob, READS_HEADER: PHOTOS_APP}
    assert feed_ids(client, photos_only, filter="all") == [photos_id]
    assert feed_ids(client, routines_app(bob), filter="all") == [routine_id]


def test_one_for_the_followers_is_seen_by_them_only(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob, cyd = (signed_up(client, name) for name in ("ada", "bob", "cyd"))
    followed(client, bob, ada)
    post_id = published(client, ada, visibility="followers")["id"]
    assert seen(client, ada, post_id)
    assert seen(client, bob, post_id)
    assert not seen(client, cyd, post_id)
    assert feed_ids(client, routines_app(bob), filter="following") == [post_id]
    assert feed_ids(client, routines_app(cyd), filter="all") == []


def test_a_block_either_way_keeps_it_apart(client: TestClient) -> None:  # noqa: F811
    ada, bob, cyd = (signed_up(client, name) for name in ("ada", "bob", "cyd"))
    post_id = published(client, ada)["id"]
    blocked = client.put(f"/users/{public_id(client, bob)}/block", headers=ada)
    assert blocked.status_code == 204
    blocks = client.put(f"/users/{public_id(client, ada)}/block", headers=cyd)
    assert blocks.status_code == 204
    for other in (bob, cyd):
        assert not seen(client, other, post_id)
        assert feed_ids(client, routines_app(other)) == []


def test_it_is_reacted_to_and_reported_as_a_post(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)["id"]
    reacted = client.put(
        f"/drawings/{post_id}/reaction",
        json={"kind": "fire"},
        headers=routines_app(bob),
    )
    assert reacted.status_code in (200, 204), reacted.text
    report = {**_load("report-request.json"), "id": post_id}
    assert client.post("/reports", json=report, headers=bob).status_code == 204


# --- Its routine, done and copied ---


def test_the_routine_changed_or_deleted_leaves_the_post_as_it_was(
    client: TestClient,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    mine = {**routine(), "updated_at": "2026-12-04T09:00:00Z"}
    kept = client.put("/me/stretch-routines/sr9p3n6w2d5h", json=mine, headers=ada)
    assert kept.status_code == 201, kept.text
    post = published(client, ada)
    changed = {**mine, "name": "Shorter", "updated_at": "2026-12-04T10:00:00Z"}
    client.put("/me/stretch-routines/sr9p3n6w2d5h", json=changed, headers=ada)
    one = client.get(f"/drawings/{post['id']}", headers=routines_app(ada)).json()
    assert one["routine"] == request()["routine"]
    gone = client.delete("/me/stretch-routines/sr9p3n6w2d5h", headers=ada)
    assert gone.status_code == 204
    one = client.get(f"/drawings/{post['id']}", headers=routines_app(ada)).json()
    assert one["routine"] == request()["routine"]


def test_save_to_my_routines_makes_a_routine_of_its_own(
    client: TestClient,  # noqa: F811
) -> None:
    # The phone copies the routine of the post into the routines of whoever
    # sees it, with a new key: the route of the routines, none of its own.
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    post = published(client, ada)
    shown = client.get(f"/drawings/{post['id']}", headers=routines_app(bob)).json()
    copied = {**shown["routine"], "updated_at": "2026-12-04T10:00:00Z"}
    answer = client.put("/me/stretch-routines/srbobcopy001", json=copied, headers=bob)
    assert answer.status_code == 201, answer.text
    (mine,) = client.get("/me/stretch-routines", headers=bob).json()["routines"]
    assert mine["items"] == request()["routine"]["items"]
    assert client.get("/me/stretch-routines", headers=ada).json()["routines"] == []


def test_do_this_routine_is_a_stretching_session(
    client: TestClient,  # noqa: F811
) -> None:
    # «Do this routine» saves a stretching session (TASK-475) that names the
    # routine done: no route of its own.
    bob = signed_up(client, "bob")
    session = {
        **_load("stretch-session.json"),
        "routine": "srbobcopy001",
        "minutes": 10,
        "exercises": 8,
    }
    answer = client.put("/me/stretch-sessions/s0bob0000001", json=session, headers=bob)
    assert answer.status_code in (200, 201), answer.text


# --- And the posts of a plan ---


def test_a_plan_posted_with_its_key_is_not_turned_into_one(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    plan = plan_published(client, ada, key=KEY)
    answer = client.put(f"/me/routine-posts/{KEY}", json=request(), headers=ada)
    assert answer.status_code == 409
    assert client.get(f"/me/routine-posts/{KEY}", headers=ada).status_code == 404
    assert client.get(f"/me/plan-posts/{KEY}", headers=ada).json()["id"] == plan["id"]
    assert client.delete(f"/me/routine-posts/{KEY}", headers=ada).status_code == 204
    assert len(drawing_rows(database)) == 1


def test_the_routes_of_the_plans_never_reach_it(
    client: TestClient,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    post = published(client, ada)
    assert client.get(f"/me/plan-posts/{KEY}", headers=ada).status_code == 404
    plan = _load("plan-post-request.json")
    assert (
        client.put(f"/me/plan-posts/{KEY}", json=plan, headers=ada).status_code == 409
    )
    assert client.delete(f"/me/plan-posts/{KEY}", headers=ada).status_code == 204
    assert client.get(f"/me/routine-posts/{KEY}", headers=ada).json() == post


def test_the_database_keeps_a_routine_off_any_other_drawing(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    # The check of 0100: only a drawing without a run, a night or a plan,
    # published, has a routine.
    ada = signed_up(client, "ada")
    plan_published(client, ada, key="plan00000001")
    with pytest.raises(psycopg.errors.CheckViolation):
        with database.connect() as conn:
            conn.execute(
                "UPDATE drawings SET stretch_routine = %s::jsonb"
                " WHERE key = 'plan00000001'",
                ('{"name": "x", "items": []}',),
            )
