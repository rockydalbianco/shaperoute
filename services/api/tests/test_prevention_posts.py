"""A «Prevention» routine done, as a post (TASK-634 part C, ADR-0481), in a
real PostgreSQL: a drawing without a run that carries the zone, the minutes
and the exercises, published as it is made and kept as it was posted; seen
as any post by who may see it, and only by an app that reads `prevention`;
never reached by the routes of the other posts without a run, nor they by
its. An app of before reads every drawing as it did. The app and the
helpers are test_photo_posts.py's."""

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
from test_routine_posts import published as routine_published
from test_strava import WallClock

from shaperoute_api.db import Database, migrations
from shaperoute_api.prevention_posts import (
    MyPreventionPostBody,
    PreventionPostRequestBody,
)
from shaperoute_api.reads import READS_HEADER

KEY = "pv4n8s2k7d1q"


def _without_prevention(reads: str) -> str:
    return ",".join(kind for kind in reads.split(",") if kind != "prevention")


# The app says `prevention` since part D: here «today's app» is the one of
# before, which does not.
TODAY_APP = _without_prevention(TODAY_APP)
PHOTOS_APP = _without_prevention(PHOTOS_APP)
PREVENTION_APP = f"{TODAY_APP},prevention"
# Every kind of post without a run but this one.
EVERYTHING_ELSE = f"{PHOTOS_APP},sleep,plans,routines,recipes"


def prevention_app(headers: Headers) -> Headers:
    """The headers of an app that reads the «Prevention» routines posted."""
    return {**headers, READS_HEADER: PREVENTION_APP}


def request(**changes: Any) -> dict[str, Any]:
    return {**copy.deepcopy(_load("prevention-post-request.json")), **changes}


def done(**changes: Any) -> dict[str, Any]:
    return {**request()["prevention"], **changes}


def published(
    client: TestClient,  # noqa: F811
    me: Headers,
    key: str = KEY,
    **changes: Any,
) -> dict[str, Any]:
    answer = client.put(
        f"/me/prevention-posts/{key}", json=request(**changes), headers=me
    )
    assert answer.status_code == 200, answer.text
    return dict(answer.json())


def seen(client: TestClient, me: Headers, post_id: str) -> bool:  # noqa: F811
    answer = client.get(f"/drawings/{post_id}", headers=prevention_app(me))
    return answer.status_code == 200


# --- The bodies ---


def test_the_migration_is_there() -> None:
    assert "0131_prevention_posts.sql" in [path.name for path in migrations()]


def test_the_examples_are_the_bodies() -> None:
    asked = PreventionPostRequestBody(**_load("prevention-post-request.json"))
    assert asked.visibility == "followers"
    assert asked.prevention.model_dump(mode="json") == request()["prevention"]
    mine = MyPreventionPostBody(**_load("my-prevention-post.json"))
    assert mine.model_dump(mode="json") == _load("my-prevention-post.json")
    assert mine.prevention == request()["prevention"]


@pytest.mark.parametrize("visibility", ["only_me", "nobody", None])
def test_only_everyone_or_the_followers_see_one(visibility: str | None) -> None:
    with pytest.raises(ValidationError):
        PreventionPostRequestBody(**request(visibility=visibility))


@pytest.mark.parametrize(
    "changes",
    [
        {"zone": "elbow"},
        {"zone": "lower_back"},
        {"minutes": 0},
        {"minutes": 61},
        {"exercises": []},
        {"exercises": ["x"] * 13},
        {"exercises": ["with space"]},
        {"exercises": ["x" * 41]},
        # Nothing about pain or health is taken.
        {"pain": 3},
        {"note": "my knee hurts"},
    ],
)
def test_what_was_done_is_a_zone_minutes_and_keys(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        PreventionPostRequestBody(**request(prevention=done(**changes)))


def test_what_was_done_is_needed_and_nothing_else_is_taken() -> None:
    without = request()
    del without["prevention"]
    with pytest.raises(ValidationError):
        PreventionPostRequestBody(**without)
    with pytest.raises(ValidationError):
        PreventionPostRequestBody(**request(title="Mine"))


@pytest.mark.parametrize("zone", ["shoulder", "knee", "lowerBack", "ankle", "hip"])
def test_the_five_zones_are_taken(zone: str) -> None:
    asked = PreventionPostRequestBody(**request(prevention=done(zone=zone)))
    assert asked.prevention.zone == zone


@pytest.mark.parametrize("reads", [None, TODAY_APP, EVERYTHING_ELSE])
def test_an_app_of_before_reads_every_other_post_as_it_did(
    client: TestClient,  # noqa: F811
    reads: str | None,
) -> None:
    # With a routine done among them, an app that does not say `prevention`
    # gets the posts it got before, none of them this one, and the field
    # always null: what it does not know it leaves unread.
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    published(client, ada, visibility="everyone")
    photos_id = posted(client, ada, key="photos000001")
    plan_id = plan_published(client, ada, key="plan00000001")["id"]
    routine_id = routine_published(client, ada, key="routine00001")["id"]
    headers = bob if reads is None else {**bob, READS_HEADER: reads}
    answer = client.get("/feed", params={"filter": "all"}, headers=headers)
    posts = answer.json()["posts"]
    shown = [post["id"] for post in posts]
    expected = {
        None: [],
        TODAY_APP: [],
        EVERYTHING_ELSE: [plan_id, photos_id, routine_id],
    }[reads]
    assert sorted(shown) == sorted(expected)
    for post in posts:
        assert post["source"] != "prevention" and post["prevention"] is None


# --- Made, changed, deleted ---


def test_a_post_is_made_once_and_published_at_once(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    first = published(client, ada)
    assert first["key"] == KEY
    assert first["prevention"] == request()["prevention"]
    assert first["visibility"] == "followers"
    assert first["description"] is None
    assert first["published_at"] is not None
    assert client.get(f"/me/prevention-posts/{KEY}", headers=ada).json() == first
    (row,) = drawing_rows(database)
    assert row["run_id"] is None and row["trackless"] is True

    # Sent again, the same post: its line and who sees it change, what was
    # done stays as it was posted, and it is not published again.
    wall.t += timedelta(hours=1)
    again = published(
        client,
        ada,
        visibility="everyone",
        description="Every other day.",
        prevention=done(zone="knee", minutes=9),
    )
    assert again["id"] == first["id"]
    assert again["published_at"] == first["published_at"]
    assert (again["visibility"], again["description"]) == (
        "everyone",
        "Every other day.",
    )
    assert again["prevention"] == first["prevention"]


def test_its_line_is_checked_as_a_drawing_s(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client, "ada")
    too_long = client.put(
        f"/me/prevention-posts/{KEY}",
        json=request(description="x" * 501),
        headers=ada,
    )
    assert too_long.status_code == 422
    empty = published(client, ada, description="   ")
    assert empty["description"] is None


def test_a_body_that_is_not_one_is_refused_and_writes_nothing(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    for body in (
        request(visibility="only_me"),
        request(prevention=done(zone="elbow")),
        request(prevention=done(pain=3)),
    ):
        answer = client.put(f"/me/prevention-posts/{KEY}", json=body, headers=ada)
        assert answer.status_code == 422, answer.text
    assert drawing_rows(database) == []


def test_deleted_it_is_gone(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    published(client, ada)
    for _ in range(2):
        gone = client.delete(f"/me/prevention-posts/{KEY}", headers=ada)
        assert gone.status_code == 204
    assert drawing_rows(database) == []
    assert client.get(f"/me/prevention-posts/{KEY}", headers=ada).status_code == 404


def test_each_account_has_its_own_keys(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    assert published(client, ada)["id"] != published(client, bob)["id"]
    # One never reads, changes or deletes the other's.
    assert client.delete(f"/me/prevention-posts/{KEY}", headers=bob).status_code == 204
    assert client.get(f"/me/prevention-posts/{KEY}", headers=ada).status_code == 200
    assert len(drawing_rows(database)) == 1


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
    activities = client.get("/me/activities", headers=prevention_app(ada)).json()
    assert activities["activities"] == []
    assert client.get(f"/me/activities/{KEY}", headers=ada).status_code == 404


def test_every_request_needs_a_token(client: TestClient) -> None:  # noqa: F811
    assert client.get(f"/me/prevention-posts/{KEY}").status_code == 401
    assert client.put(f"/me/prevention-posts/{KEY}", json=request()).status_code == 401
    assert client.delete(f"/me/prevention-posts/{KEY}").status_code == 401


# --- The other posts without a run ---


def test_a_post_of_photos_with_its_key_is_not_turned_into_one(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    photos = photo_post_kept(client, ada, key=KEY)
    answer = client.put(f"/me/prevention-posts/{KEY}", json=request(), headers=ada)
    assert answer.status_code == 409
    assert client.get(f"/me/prevention-posts/{KEY}", headers=ada).status_code == 404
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
    assert client.get(f"/me/prevention-posts/{KEY}", headers=ada).json() == post


def test_a_routine_or_a_plan_posted_with_its_key_is_not_turned_into_one(
    client: TestClient,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    routine_published(client, ada, key="routine00001")
    plan_published(client, ada, key="plan00000001")
    for key in ("routine00001", "plan00000001"):
        answer = client.put(f"/me/prevention-posts/{key}", json=request(), headers=ada)
        assert answer.status_code == 409
        gone = client.delete(f"/me/prevention-posts/{key}", headers=ada)
        assert gone.status_code == 204
    assert client.get("/me/routine-posts/routine00001", headers=ada).status_code == 200
    assert client.get("/me/plan-posts/plan00000001", headers=ada).status_code == 200


def test_the_routes_of_the_routines_never_reach_it(
    client: TestClient,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    post = published(client, ada)
    assert client.get(f"/me/routine-posts/{KEY}", headers=ada).status_code == 404
    taken = client.put(
        f"/me/routine-posts/{KEY}", json=_load("routine-post-request.json"), headers=ada
    )
    assert taken.status_code == 409
    assert client.delete(f"/me/routine-posts/{KEY}", headers=ada).status_code == 204
    assert client.get(f"/me/prevention-posts/{KEY}", headers=ada).json() == post


# --- Who reads it, and what ---


def test_it_is_answered_as_a_drawing_with_what_was_done(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada, visibility="everyone")["id"]
    one = client.get(f"/drawings/{post_id}", headers=prevention_app(bob)).json()
    assert one["source"] == "prevention"
    assert one["prevention"] == request()["prevention"]
    assert one["plan"] is None and one["routine"] is None and one["recipe"] is None
    assert one["activity"] is None and one["title"] is None
    assert (one["distance_m"], one["duration_s"]) == (0, 0)
    assert one["started_at"] == one["published_at"]
    assert one["track"] == [] and one["photos"] == []
    assert one["linkable"] is False and one["sleep"] is None
    assert one["author"]["username"] == "ada"
    (post,) = client.get("/feed", headers=prevention_app(bob)).json()["posts"]
    assert (post["id"], post["source"]) == (post_id, "prevention")
    assert post["prevention"] == request()["prevention"]
    profile = client.get(
        f"/users/{public_id(client, ada)}/drawings", headers=prevention_app(bob)
    ).json()
    assert [drawing["id"] for drawing in profile["drawings"]] == [post_id]


def test_the_other_posts_have_none(client: TestClient) -> None:  # noqa: F811
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    photos_id = posted(client, ada, key="photos000001")
    both = {**bob, READS_HEADER: f"{PHOTOS_APP},prevention"}
    one = client.get(f"/drawings/{photos_id}", headers=both).json()
    assert (one["source"], one["prevention"]) == ("photos", None)


@pytest.mark.parametrize("reads", [None, TODAY_APP, PHOTOS_APP, EVERYTHING_ELSE])
def test_an_app_that_does_not_read_prevention_never_receives_it(
    client: TestClient,  # noqa: F811
    reads: str | None,
) -> None:
    # The app of before the header, today's, the one of the posts of photos
    # only and the one of every other post without a run: to each the post
    # is not there, its author's too.
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada, visibility="everyone")["id"]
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
    done_id = published(client, ada, visibility="everyone")["id"]
    photos_id = posted(client, ada, key="photos000001")
    both = {**bob, READS_HEADER: f"{PHOTOS_APP},prevention"}
    assert sorted(feed_ids(client, both, filter="all")) == sorted([done_id, photos_id])
    photos_only = {**bob, READS_HEADER: PHOTOS_APP}
    assert feed_ids(client, photos_only, filter="all") == [photos_id]
    assert feed_ids(client, prevention_app(bob), filter="all") == [done_id]


def test_one_for_the_followers_is_seen_by_them_only(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob, cyd = (signed_up(client, name) for name in ("ada", "bob", "cyd"))
    followed(client, bob, ada)
    post_id = published(client, ada, visibility="followers")["id"]
    assert seen(client, ada, post_id)
    assert seen(client, bob, post_id)
    assert not seen(client, cyd, post_id)
    assert feed_ids(client, prevention_app(bob), filter="following") == [post_id]
    assert feed_ids(client, prevention_app(cyd), filter="all") == []
    profile = client.get(
        f"/users/{public_id(client, ada)}/drawings", headers=prevention_app(cyd)
    ).json()
    assert profile["drawings"] == []


def test_a_block_either_way_keeps_it_apart(client: TestClient) -> None:  # noqa: F811
    ada, bob, cyd = (signed_up(client, name) for name in ("ada", "bob", "cyd"))
    post_id = published(client, ada, visibility="everyone")["id"]
    blocked = client.put(f"/users/{public_id(client, bob)}/block", headers=ada)
    assert blocked.status_code == 204
    blocks = client.put(f"/users/{public_id(client, ada)}/block", headers=cyd)
    assert blocks.status_code == 204
    for other in (bob, cyd):
        assert not seen(client, other, post_id)
        assert feed_ids(client, prevention_app(other)) == []


def test_it_is_reacted_to_and_reported_as_a_post(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada, visibility="everyone")["id"]
    reacted = client.put(
        f"/drawings/{post_id}/reaction",
        json={"kind": "fire"},
        headers=prevention_app(bob),
    )
    assert reacted.status_code in (200, 204), reacted.text
    report = {**_load("report-request.json"), "id": post_id}
    assert client.post("/reports", json=report, headers=bob).status_code == 204


def listed(client: TestClient, me: Headers, of: Headers) -> list[str]:  # noqa: F811
    """The drawings on the profile of `of`, as `me` gets them."""
    answer = client.get(f"/users/{public_id(client, of)}/drawings", headers=me)
    assert answer.status_code == 200, answer.text
    return [drawing["id"] for drawing in answer.json()["drawings"]]


def test_one_hidden_from_a_report_is_its_owner_s_only(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada, visibility="everyone")["id"]
    with database.connect() as conn:
        conn.execute("UPDATE drawings SET hidden_at = now() WHERE id = %s", (post_id,))
    assert not seen(client, bob, post_id)
    assert feed_ids(client, prevention_app(bob), filter="all") == []
    assert listed(client, prevention_app(bob), ada) == []
    # Its owner sees it as before, as every post hidden (ADR-0251).
    assert seen(client, ada, post_id)
    assert listed(client, prevention_app(ada), ada) == [post_id]


def test_the_posts_of_a_member_hidden_are_not_shown(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada, visibility="everyone")["id"]
    with database.connect() as conn:
        conn.execute("UPDATE users SET hidden_at = now() WHERE username = 'ada'")
    assert not seen(client, bob, post_id)
    assert feed_ids(client, prevention_app(bob), filter="all") == []


@pytest.mark.parametrize("feed_filter", ["all", "following"])
def test_each_tab_of_the_feed_and_the_profile_follow_what_the_app_reads(
    client: TestClient,  # noqa: F811
    feed_filter: str,
) -> None:
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    followed(client, bob, ada)
    post_id = published(client, ada, visibility="everyone")["id"]
    without = {**bob, READS_HEADER: EVERYTHING_ELSE}
    assert feed_ids(client, prevention_app(bob), filter=feed_filter) == [post_id]
    assert feed_ids(client, without, filter=feed_filter) == []
    assert listed(client, prevention_app(bob), ada) == [post_id]
    assert listed(client, without, ada) == []


def test_the_number_on_the_profile_counts_it_whatever_the_app_reads(
    client: TestClient,  # noqa: F811
) -> None:
    # Known and left so (prevention_posts.py): the number of drawings on a
    # profile counts every drawing published the viewer may see, as it does
    # a recipe, a plan or a routine posted; to an app that does not read
    # `prevention` it is one more than its list shows.
    ada, bob, cyd = (signed_up(client, name) for name in ("ada", "bob", "cyd"))
    followed(client, bob, ada)
    published(client, ada, visibility="followers")
    address = f"/users/{public_id(client, ada)}"
    for headers in (prevention_app(bob), {**bob, READS_HEADER: EVERYTHING_ELSE}, bob):
        assert client.get(address, headers=headers).json()["drawings"] == 1
    # Who may not see the post does not count it.
    assert client.get(address, headers=prevention_app(cyd)).json()["drawings"] == 0


def test_it_has_no_public_link(client: TestClient) -> None:  # noqa: F811
    ada = signed_up(client, "ada")
    post_id = published(client, ada, visibility="everyone")["id"]
    one = client.get(f"/drawings/{post_id}", headers=prevention_app(ada)).json()
    assert one["linkable"] is False and one["track_photo"] is False


# --- The database ---


def test_the_database_keeps_it_off_any_other_drawing(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    # The check of 0131: only a drawing without a run, a night, a plan, a
    # routine or a recipe, published and not for its owner only, has one.
    ada = signed_up(client, "ada")
    plan_published(client, ada, key="plan00000001")
    with pytest.raises(psycopg.errors.CheckViolation):
        with database.connect() as conn:
            conn.execute(
                "UPDATE drawings SET prevention = %s::jsonb"
                " WHERE key = 'plan00000001'",
                ('{"zone": "knee", "minutes": 5, "exercises": ["bridge"]}',),
            )
    published(client, ada)
    with pytest.raises(psycopg.errors.CheckViolation):
        with database.connect() as conn:
            conn.execute(
                "UPDATE drawings SET visibility = 'only_me' WHERE key = %s", (KEY,)
            )
