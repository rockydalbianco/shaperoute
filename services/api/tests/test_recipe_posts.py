"""A member's own recipe as a post (TASK-564 part A, ADR-0442), in a real
PostgreSQL: a drawing without a run that carries the recipe, always for
everyone, published with its first photo and with one to four of them;
refused before the rules are accepted; no number of calories in it; its
words through the filter; seen as any post by who may see it, and only by an
app that reads `recipes`; listed in «Community recipes» by language, group
and date; gone with its owner's account. The app and the helpers are
test_photo_posts.py's."""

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
from test_plan_posts import published as plan_published
from test_push import signed_up
from test_routine_posts import request as routine_request
from test_strava import WallClock

from shaperoute_api.db import Database, migrations
from shaperoute_api.drawings import DrawingBody, DrawingDetailBody
from shaperoute_api.feed import FeedPostBody
from shaperoute_api.reads import READS_HEADER
from shaperoute_api.recipe_posts import (
    MAX_GRAMS,
    MAX_INGREDIENTS,
    MAX_LINE_LENGTH,
    MAX_MINUTES,
    MAX_NAME_LENGTH,
    MAX_RECIPE_PHOTOS,
    MAX_SERVINGS,
    MAX_STEP_LENGTH,
    MAX_STEPS,
    CommunityRecipesBody,
    MyRecipePostBody,
    RecipePostRequestBody,
    RecipeRulesBody,
)

KEY = "rc5m8q2w7x3k"
RECIPES_APP = f"{TODAY_APP},recipes"
# What the app of today says (reads.json): every kind but the recipes, which
# it reads from part C1 on.
EVERYTHING_BUT_RECIPES = f"{PHOTOS_APP},sleep,plans,routines"
# What a recipe is made of, and nothing else: no number of calories.
RECIPE_FIELDS = {
    "name",
    "group",
    "servings",
    "prep_min",
    "cook_min",
    "language",
    "ingredients",
    "steps",
}


def recipes_app(headers: Headers) -> Headers:
    """The headers of an app that reads the recipes posted."""
    return {**headers, READS_HEADER: RECIPES_APP}


def recipe(**changes: Any) -> dict[str, Any]:
    example = copy.deepcopy(_load("recipe-post-request.json"))["recipe"]
    return {**example, **changes}


def request(**changes: Any) -> dict[str, Any]:
    return {"recipe": recipe(**changes)}


def accepted(client: TestClient, me: Headers) -> None:  # noqa: F811
    """`me` accepted the rules of the recipes."""
    answer = client.put("/me/recipe-rules", headers=me)
    assert answer.status_code == 200, answer.text


def writer(client: TestClient, name: str) -> Headers:  # noqa: F811
    """An account that accepted the rules."""
    me = signed_up(client, name)
    accepted(client, me)
    return me


def kept(
    client: TestClient,  # noqa: F811
    me: Headers,
    key: str = KEY,
    **changes: Any,
) -> dict[str, Any]:
    answer = client.put(f"/me/recipe-posts/{key}", json=request(**changes), headers=me)
    assert answer.status_code == 200, answer.text
    return dict(answer.json())


def with_photo(
    client: TestClient,  # noqa: F811
    me: Headers,
    n: int = 1,
    key: str = KEY,
) -> dict[str, Any]:
    answer = client.put(f"/me/recipe-posts/{key}/photos/{n}", json=PHOTO, headers=me)
    assert answer.status_code == 200, answer.text
    return dict(answer.json())


def published(
    client: TestClient,  # noqa: F811
    me: Headers,
    key: str = KEY,
    **changes: Any,
) -> str:
    """A recipe with its cover, so published: the id of its post."""
    kept(client, me, key, **changes)
    return str(with_photo(client, me, key=key)["id"])


def seen(client: TestClient, me: Headers, post_id: str) -> bool:  # noqa: F811
    answer = client.get(f"/drawings/{post_id}", headers=recipes_app(me))
    return answer.status_code == 200


def listed(client: TestClient, me: Headers, **query: Any) -> list[str]:  # noqa: F811
    answer = client.get("/recipes", params=query, headers=me)
    assert answer.status_code == 200, answer.text
    return [one["id"] for one in answer.json()["recipes"]]


# --- The bodies ---


def test_the_migration_is_there() -> None:
    assert "0106_recipe_posts.sql" in [path.name for path in migrations()]


def test_the_examples_are_the_bodies() -> None:
    asked = RecipePostRequestBody(**_load("recipe-post-request.json"))
    assert asked.recipe.model_dump(mode="json") == recipe()
    assert set(recipe()) == RECIPE_FIELDS
    mine = MyRecipePostBody(**_load("my-recipe-post.json"))
    assert mine.model_dump(mode="json") == _load("my-recipe-post.json")
    assert mine.recipe == recipe()
    page = CommunityRecipesBody(**_load("community-recipes.json"))
    assert page.model_dump(mode="json") == _load("community-recipes.json")
    for one in page.recipes:
        # Each a recipe that could be sent as it is.
        assert (
            RecipePostRequestBody(recipe=one.recipe).recipe.model_dump(mode="json")
            == one.recipe
        )
    assert RecipeRulesBody(accepted_at=None).model_dump() == {"accepted_at": None}


def test_who_sees_it_is_never_said() -> None:
    # Always everyone: a visibility sent is refused, as any other field.
    for extra in ({"visibility": "followers"}, {"description": "Mine"}):
        with pytest.raises(ValidationError):
            RecipePostRequestBody(**request(), **extra)


@pytest.mark.parametrize(
    "missing", ["name", "group", "servings", "language", "ingredients", "steps"]
)
def test_what_a_recipe_needs(missing: str) -> None:
    body = recipe()
    del body[missing]
    with pytest.raises(ValidationError):
        RecipePostRequestBody(recipe=body)


def test_its_times_may_be_left_out() -> None:
    body = recipe()
    del body["prep_min"], body["cook_min"]
    kept_recipe = RecipePostRequestBody(recipe=body).recipe.model_dump(mode="json")
    assert (kept_recipe["prep_min"], kept_recipe["cook_min"]) == (None, None)
    assert RecipePostRequestBody(**request(prep_min=0, cook_min=0)).recipe.cook_min == 0


@pytest.mark.parametrize(
    "wrong",
    [
        {"name": ""},
        {"name": "   "},
        {"name": "x" * (MAX_NAME_LENGTH + 1)},
        {"name": "Lemon\nrisotto"},
        {"group": "main"},
        {"group": "drinks"},
        {"servings": 0},
        {"servings": MAX_SERVINGS + 1},
        {"prep_min": -1},
        {"cook_min": MAX_MINUTES + 1},
        {"language": "english"},
        {"language": "EN"},
        {"ingredients": []},
        {"ingredients": [{"text": "Salt"}] * (MAX_INGREDIENTS + 1)},
        {"ingredients": [{"key": "usda-168877"}]},
        {"ingredients": [{"key": "usda-168877", "grams": 0}]},
        {"ingredients": [{"key": "usda-168877", "grams": MAX_GRAMS + 1}]},
        {"ingredients": [{"key": "Rice", "grams": 100}]},
        # A food of the phone's own: no other phone has it.
        {"ingredients": [{"key": "own-12", "grams": 100}]},
        {"ingredients": [{"text": ""}]},
        {"ingredients": [{"text": "x" * (MAX_LINE_LENGTH + 1)}]},
        {"ingredients": [{"text": "Salt", "grams": 5}]},
        {"ingredients": ["Salt"]},
        {"steps": []},
        {"steps": [""]},
        {"steps": ["Stir."] * (MAX_STEPS + 1)},
        {"steps": ["x" * (MAX_STEP_LENGTH + 1)]},
        {"steps": ["Stir.\x00"]},
    ],
)
def test_a_recipe_is_checked(wrong: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        RecipePostRequestBody(**request(**wrong))


@pytest.mark.parametrize(
    "number", ["kcal", "calories", "kcal_per_serving", "protein_g", "macros"]
)
def test_no_number_of_calories_is_taken(number: str) -> None:
    # Not on the recipe, not on a food, not on a line typed by hand.
    with pytest.raises(ValidationError):
        RecipePostRequestBody(**request(**{number: 320}))
    for item in ({"key": "usda-168877", "grams": 160}, {"text": "Salt"}):
        with pytest.raises(ValidationError):
            RecipePostRequestBody(**request(ingredients=[{**item, number: 320}]))
    with pytest.raises(ValidationError):
        RecipePostRequestBody(**request(), **{number: 320})


def test_its_words_are_kept_tidy() -> None:
    body = RecipePostRequestBody(
        **request(
            name="  Lemon risotto ",
            ingredients=[{"text": " A pinch of salt  "}],
            steps=["  Stir.\r\nThen rest. "],
        )
    ).recipe.model_dump(mode="json")
    assert body["name"] == "Lemon risotto"
    assert body["ingredients"] == [{"text": "A pinch of salt"}]
    assert body["steps"] == ["Stir.\nThen rest."]


# --- What an app of before reads ---


@pytest.mark.parametrize(
    ("name", "model"),
    [
        ("drawing-details.json", DrawingDetailBody),
        ("drawings-details.json", DrawingBody),
        ("feed.json", FeedPostBody),
    ],
)
def test_a_body_written_before_the_recipes_is_still_one(
    name: str, model: type[DrawingBody]
) -> None:
    # Written before TASK-564, without `recipe`: still a body, with no
    # recipe. An app of before never asks for it.
    example = _load(name)
    for one in example.get("posts", example.get("drawings", [example])):
        assert "recipe" not in one
        assert model.model_validate(one).recipe is None


@pytest.mark.parametrize("reads", [None, TODAY_APP, EVERYTHING_BUT_RECIPES])
def test_an_app_of_before_reads_every_other_post_as_it_did(
    client: TestClient,  # noqa: F811
    reads: str | None,
) -> None:
    # With a recipe posted among them, an app that does not say `recipes`
    # gets the posts it got before, none of them a recipe: above all the
    # recipe, which has photos, is never one of its posts of photos only.
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    recipe_id = published(client, ada)
    photos_id = posted(client, ada, key="photos000001")
    plan_id = plan_published(client, ada, key="plan00000001")["id"]
    headers = bob if reads is None else {**bob, READS_HEADER: reads}
    answer = client.get("/feed", params={"filter": "all"}, headers=headers)
    posts = answer.json()["posts"]
    expected = {
        None: [],
        TODAY_APP: [],
        EVERYTHING_BUT_RECIPES: [plan_id, photos_id],
    }[reads]
    assert sorted(post["id"] for post in posts) == sorted(expected)
    for post in posts:
        assert post["source"] != "recipe" and post["recipe"] is None
    for me in (ada, bob):
        mine = me if reads is None else {**me, READS_HEADER: reads}
        assert client.get(f"/drawings/{recipe_id}", headers=mine).status_code == 404
        profile = client.get(
            f"/users/{public_id(client, ada)}/drawings", headers=mine
        ).json()
        assert recipe_id not in [drawing["id"] for drawing in profile["drawings"]]
        photos = client.get(f"/users/{public_id(client, ada)}/photos", headers=mine)
        assert recipe_id not in photos.text


def test_an_app_of_both_reads_both(client: TestClient) -> None:  # noqa: F811
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    recipe_id = published(client, ada)
    photos_id = posted(client, ada, key="photos000001")
    both = {**bob, READS_HEADER: f"{PHOTOS_APP},recipes"}
    assert sorted(feed_ids(client, both, filter="all")) == sorted(
        [recipe_id, photos_id]
    )
    photos_only = {**bob, READS_HEADER: PHOTOS_APP}
    assert feed_ids(client, photos_only, filter="all") == [photos_id]
    assert feed_ids(client, recipes_app(bob), filter="all") == [recipe_id]


# --- The rules ---


def test_without_the_rules_accepted_nothing_is_published(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada = signed_up(client, "ada")
    assert client.get("/me/recipe-rules", headers=ada).json() == {"accepted_at": None}
    refused = client.put(f"/me/recipe-posts/{KEY}", json=request(), headers=ada)
    assert refused.status_code == 403, refused.text
    assert refused.json()["error"]["code"] == "http_error"
    assert drawing_rows(database) == []

    first = client.put("/me/recipe-rules", headers=ada)
    assert first.status_code == 200, first.text
    when = first.json()["accepted_at"]
    assert when is not None
    # Accepted once: a day later the date is still the first one.
    wall.t += timedelta(days=1)
    assert client.put("/me/recipe-rules", headers=ada).json() == {"accepted_at": when}
    assert client.get("/me/recipe-rules", headers=ada).json() == {"accepted_at": when}
    assert kept(client, ada)["key"] == KEY


def test_each_account_accepts_for_itself(client: TestClient) -> None:  # noqa: F811
    writer(client, "ada")
    bob = signed_up(client, "bob")
    assert client.get("/me/recipe-rules", headers=bob).json() == {"accepted_at": None}
    refused = client.put(f"/me/recipe-posts/{KEY}", json=request(), headers=bob)
    assert refused.status_code == 403


# --- Made, changed, deleted ---


def test_it_is_published_with_its_first_photo_for_everyone(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    first = kept(client, ada)
    assert first["key"] == KEY
    assert first["recipe"] == recipe()
    assert first["published_at"] is None and first["photos"] == []
    assert client.get(f"/me/recipe-posts/{KEY}", headers=ada).json() == first
    (row,) = drawing_rows(database)
    assert row["run_id"] is None and row["trackless"] is True
    assert row["visibility"] == "everyone"
    # Without its cover nobody but its owner finds it.
    post_id = first["id"]
    assert not seen(client, bob, post_id)
    assert feed_ids(client, recipes_app(bob)) == []
    assert listed(client, bob) == [] and listed(client, ada) == []
    assert seen(client, ada, post_id)

    wall.t += timedelta(minutes=5)
    covered = with_photo(client, ada)
    assert covered["published_at"] is not None
    assert [photo["n"] for photo in covered["photos"]] == [1]
    assert seen(client, bob, post_id)
    assert feed_ids(client, recipes_app(bob)) == [post_id]
    assert listed(client, bob) == [post_id]
    # More photos, a minute later, do not publish it again.
    wall.t += timedelta(minutes=1)
    for n in range(2, MAX_RECIPE_PHOTOS + 1):
        more = with_photo(client, ada, n=n)
    assert more["published_at"] == covered["published_at"]
    assert [photo["n"] for photo in more["photos"]] == [1, 2, 3, 4]
    (row,) = drawing_rows(database)
    assert row["visibility"] == "everyone" and row["published_at"] is not None


@pytest.mark.parametrize("n", [0, MAX_RECIPE_PHOTOS + 1, 10])
def test_it_has_four_photos_at_most(client: TestClient, n: int) -> None:  # noqa: F811
    ada = writer(client, "ada")
    kept(client, ada)
    answer = client.put(f"/me/recipe-posts/{KEY}/photos/{n}", json=PHOTO, headers=ada)
    assert answer.status_code == 422
    gone = client.delete(f"/me/recipe-posts/{KEY}/photos/{n}", headers=ada)
    assert gone.status_code == 422


def test_its_last_photo_gone_it_waits_again(client: TestClient) -> None:  # noqa: F811
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)
    with_photo(client, ada, n=2)
    one = f"/me/recipe-posts/{KEY}/photos/1"
    assert client.delete(one, headers=ada).status_code == 204
    # The second is the cover now: still published.
    assert listed(client, bob) == [post_id]
    two = f"/me/recipe-posts/{KEY}/photos/2"
    assert client.delete(two, headers=ada).status_code == 204
    assert not seen(client, bob, post_id)
    assert listed(client, bob) == []
    mine = client.get(f"/me/recipe-posts/{KEY}", headers=ada).json()
    assert mine["published_at"] is None and mine["photos"] == []
    # Again, and an empty place: the same; a post not there: 404.
    assert client.delete(one, headers=ada).status_code == 204
    other = "/me/recipe-posts/rc0000000000/photos/1"
    assert client.delete(other, headers=ada).status_code == 404
    assert client.put(other, json=PHOTO, headers=ada).status_code == 404


def test_its_owner_changes_it_and_the_post_shows_it_as_it_is_now(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)
    before = client.get(f"/me/recipe-posts/{KEY}", headers=ada).json()
    wall.t += timedelta(hours=1)
    changed = kept(
        client,
        ada,
        name="Lemon and thyme risotto",
        servings=4,
        steps=["Toast the rice.", "Cook it.", "Finish with thyme."],
    )
    # The same post, published when it was, with its photos.
    assert changed["id"] == post_id
    assert changed["published_at"] == before["published_at"]
    assert changed["photos"] == before["photos"]
    assert changed["recipe"]["name"] == "Lemon and thyme risotto"
    assert len(drawing_rows(database)) == 1
    one = client.get(f"/drawings/{post_id}", headers=recipes_app(bob)).json()
    assert one["recipe"] == changed["recipe"]
    # Sent twice the same, as after a phone without network: the same post.
    again = client.put(
        f"/me/recipe-posts/{KEY}", json={"recipe": changed["recipe"]}, headers=ada
    )
    assert again.status_code == 200 and again.json() == changed


def test_no_number_of_calories_is_in_its_data(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)
    with database.connect() as conn:
        row = conn.execute("SELECT recipe FROM drawings").fetchone()
    assert row is not None
    stored = row["recipe"]
    assert set(stored) == RECIPE_FIELDS
    assert [set(item) for item in stored["ingredients"]] == [
        {"key", "grams"},
        {"key", "grams"},
        {"key", "grams"},
        {"text"},
        {"text"},
    ]
    # Sent with one, it is refused and the recipe stays as it was.
    for wrong in (
        request(kcal=320),
        request(ingredients=[{"key": "usda-168877", "grams": 160, "kcal": 580}]),
    ):
        answer = client.put(f"/me/recipe-posts/{KEY}", json=wrong, headers=ada)
        assert answer.status_code == 422, answer.text
    with database.connect() as conn:
        row = conn.execute("SELECT recipe FROM drawings").fetchone()
    assert row is not None and row["recipe"] == stored
    # And none is answered: to its owner, in the post, in the list.
    one = client.get(f"/drawings/{post_id}", headers=recipes_app(bob)).json()
    (card,) = client.get("/recipes", headers=bob).json()["recipes"]
    mine = client.get(f"/me/recipe-posts/{KEY}", headers=ada).json()
    for answered in (one["recipe"], card["recipe"], mine["recipe"]):
        assert answered == stored


@pytest.mark.parametrize(
    "nasty",
    [
        {"name": "Risotto di merda"},
        {"ingredients": [{"text": "A handful of shit"}]},
        {"steps": ["Toast the rice.", "Serve it to that idiot."]},
    ],
)
def test_the_filter_reads_its_name_its_lines_and_its_steps(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
    nasty: dict[str, Any],
) -> None:
    ada = writer(client, "ada")
    answer = client.put(f"/me/recipe-posts/{KEY}", json=request(**nasty), headers=ada)
    assert answer.status_code == 422, answer.text
    assert answer.json()["error"]["code"] == "comment_rejected"
    assert drawing_rows(database) == []
    # Nor over one already there.
    post_id = published(client, ada)
    again = client.put(f"/me/recipe-posts/{KEY}", json=request(**nasty), headers=ada)
    assert again.status_code == 422
    one = client.get(f"/drawings/{post_id}", headers=recipes_app(ada)).json()
    assert one["recipe"] == recipe()


def test_deleted_it_is_gone_from_everywhere(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)
    for _ in range(2):
        assert client.delete(f"/me/recipe-posts/{KEY}", headers=ada).status_code == 204
    assert drawing_rows(database) == []
    with database.connect() as conn:
        photos = conn.execute("SELECT count(*) AS n FROM drawing_photos").fetchone()
    assert photos is not None and photos["n"] == 0
    assert client.get(f"/me/recipe-posts/{KEY}", headers=ada).status_code == 404
    assert not seen(client, bob, post_id)
    assert feed_ids(client, recipes_app(bob)) == []
    assert listed(client, bob) == []
    profile = client.get(
        f"/users/{public_id(client, ada)}/drawings", headers=recipes_app(bob)
    ).json()
    assert profile["drawings"] == []


def test_each_account_has_its_own_keys(client: TestClient) -> None:  # noqa: F811
    ada, bob = writer(client, "ada"), writer(client, "bob")
    assert published(client, ada) != published(client, bob)


def test_a_deleted_account_leaves_no_recipe_and_no_photo(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    published(client, ada)
    with_photo(client, ada, n=2)
    deleted = client.request(
        "DELETE", "/me", json={"password": _load("sign-up-request.json")["password"]},
        headers=ada,
    )  # fmt: skip
    assert deleted.status_code == 204, deleted.text
    assert drawing_rows(database) == []
    with database.connect() as conn:
        photos = conn.execute("SELECT count(*) AS n FROM drawing_photos").fetchone()
    assert photos is not None and photos["n"] == 0
    assert listed(client, bob) == []


def test_it_is_not_an_activity(client: TestClient) -> None:  # noqa: F811
    ada = writer(client, "ada")
    published(client, ada)
    activities = client.get("/me/activities", headers=recipes_app(ada)).json()
    assert activities["activities"] == []
    assert client.get(f"/me/activities/{KEY}", headers=ada).status_code == 404


def test_every_request_needs_a_token(client: TestClient) -> None:  # noqa: F811
    assert client.get("/me/recipe-rules").status_code == 401
    assert client.put("/me/recipe-rules").status_code == 401
    assert client.get(f"/me/recipe-posts/{KEY}").status_code == 401
    assert client.put(f"/me/recipe-posts/{KEY}", json=request()).status_code == 401
    assert client.delete(f"/me/recipe-posts/{KEY}").status_code == 401
    photo = f"/me/recipe-posts/{KEY}/photos/1"
    assert client.put(photo, json=PHOTO).status_code == 401
    assert client.delete(photo).status_code == 401
    assert client.get("/recipes").status_code == 401


# --- The other posts without a run ---


def test_a_post_of_photos_with_its_key_is_not_turned_into_one(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada = writer(client, "ada")
    photos = photo_post_kept(client, ada, key=KEY)
    answer = client.put(f"/me/recipe-posts/{KEY}", json=request(), headers=ada)
    assert answer.status_code == 409
    assert client.get(f"/me/recipe-posts/{KEY}", headers=ada).status_code == 404
    assert (
        client.put(
            f"/me/recipe-posts/{KEY}/photos/1", json=PHOTO, headers=ada
        ).status_code
        == 404
    )
    still = client.get(f"/me/photo-posts/{KEY}", headers=ada)
    assert still.status_code == 200 and still.json()["id"] == photos["id"]
    assert len(drawing_rows(database)) == 1


def test_the_routes_of_the_other_posts_never_reach_it(
    client: TestClient,  # noqa: F811
) -> None:
    ada = writer(client, "ada")
    published(client, ada)
    post = client.get(f"/me/recipe-posts/{KEY}", headers=ada).json()
    # Those of the photos only: it has photos, and is not one of them.
    assert client.get(f"/me/photo-posts/{KEY}", headers=ada).status_code == 404
    assert client.get("/me/photo-posts", headers=ada).json()["photo_posts"] == []
    changed = client.put(
        f"/me/photo-posts/{KEY}", json=_load("photo-post-request.json"), headers=ada
    )
    assert changed.status_code == 409
    photo = client.put(f"/me/photo-posts/{KEY}/photos/2", json=PHOTO, headers=ada)
    assert photo.status_code == 404
    gone = client.delete(f"/me/photo-posts/{KEY}/photos/1", headers=ada)
    assert gone.status_code == 404
    assert client.delete(f"/me/photo-posts/{KEY}", headers=ada).status_code == 204
    # Those of the plans and of the routines.
    plan = client.put(
        f"/me/plan-posts/{KEY}", json=_load("plan-post-request.json"), headers=ada
    )
    assert plan.status_code == 409
    routine = client.put(
        f"/me/routine-posts/{KEY}", json=routine_request(), headers=ada
    )
    assert routine.status_code == 409
    for kind in ("plan", "routine"):
        assert client.delete(f"/me/{kind}-posts/{KEY}", headers=ada).status_code == 204
    assert client.get(f"/me/recipe-posts/{KEY}", headers=ada).json() == post


def test_a_plan_posted_with_its_key_is_not_turned_into_one(
    client: TestClient,  # noqa: F811
) -> None:
    ada = writer(client, "ada")
    plan = plan_published(client, ada, key=KEY)
    answer = client.put(f"/me/recipe-posts/{KEY}", json=request(), headers=ada)
    assert answer.status_code == 409
    assert client.delete(f"/me/recipe-posts/{KEY}", headers=ada).status_code == 204
    assert client.get(f"/me/plan-posts/{KEY}", headers=ada).json() == plan


def test_the_database_keeps_a_recipe_off_any_other_drawing(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    # The check of 0106: only a drawing without a run, a night, a plan or a
    # routine has a recipe, and it is for everyone.
    ada = writer(client, "ada")
    plan_published(client, ada, key="plan00000001")
    published(client, ada)
    with pytest.raises(psycopg.errors.CheckViolation):
        with database.connect() as conn:
            conn.execute(
                "UPDATE drawings SET recipe = %s::jsonb WHERE key = 'plan00000001'",
                ('{"name": "x"}',),
            )
    with pytest.raises(psycopg.errors.CheckViolation):
        with database.connect() as conn:
            conn.execute(
                "UPDATE drawings SET visibility = 'followers' WHERE key = %s", (KEY,)
            )
    with pytest.raises(psycopg.errors.CheckViolation):
        with database.connect() as conn:
            conn.execute(
                "UPDATE drawings SET recipe = '[]'::jsonb WHERE key = %s", (KEY,)
            )


# --- Who reads it, and what ---


def test_it_is_answered_as_a_drawing_with_its_recipe_and_photos(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)
    one = client.get(f"/drawings/{post_id}", headers=recipes_app(bob)).json()
    assert one["source"] == "recipe"
    assert one["recipe"] == recipe()
    assert one["plan"] is None and one["routine"] is None
    assert one["visibility"] == "everyone" and one["public"] is True
    assert one["activity"] is None and one["title"] is None
    assert one["description"] is None
    assert (one["distance_m"], one["duration_s"]) == (0, 0)
    assert one["started_at"] == one["published_at"]
    assert one["track"] == [] and [photo["n"] for photo in one["photos"]] == [1]
    assert one["linkable"] is False and one["sleep"] is None
    assert one["author"]["username"] == "ada"
    # Its cover is read by who sees the post.
    cover = client.get(one["photos"][0]["url"], headers=bob)
    assert cover.status_code == 200
    assert cover.headers["content-type"] == "image/jpeg"
    (post,) = client.get("/feed", headers=recipes_app(bob)).json()["posts"]
    assert (post["id"], post["source"]) == (post_id, "recipe")
    assert post["recipe"] == recipe()
    profile = client.get(
        f"/users/{public_id(client, ada)}/drawings", headers=recipes_app(bob)
    ).json()
    assert [drawing["id"] for drawing in profile["drawings"]] == [post_id]
    assert profile["drawings"][0]["recipe"] == recipe()


def test_the_other_posts_have_no_recipe(client: TestClient) -> None:  # noqa: F811
    ada, bob = signed_up(client, "ada"), signed_up(client, "bob")
    photos_id = posted(client, ada, key="photos000001")
    both = {**bob, READS_HEADER: f"{PHOTOS_APP},recipes"}
    one = client.get(f"/drawings/{photos_id}", headers=both).json()
    assert one["source"] == "photos" and one["recipe"] is None


def test_it_is_reacted_to_commented_and_reported_as_a_post(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)
    reacted = client.put(
        f"/drawings/{post_id}/reaction",
        json={"kind": "fire"},
        headers=recipes_app(bob),
    )
    assert reacted.status_code in (200, 204), reacted.text
    report = {**_load("report-request.json"), "id": post_id}
    assert client.post("/reports", json=report, headers=bob).status_code == 204
    # Its owner is known: one cannot report oneself.
    assert client.post("/reports", json=report, headers=ada).status_code == 422


def test_a_block_either_way_keeps_it_apart(client: TestClient) -> None:  # noqa: F811
    ada, bob, cyd, dee = (
        writer(client, "ada"),
        signed_up(client, "bob"),
        signed_up(client, "cyd"),
        signed_up(client, "dee"),
    )
    post_id = published(client, ada)
    blocked = client.put(f"/users/{public_id(client, bob)}/block", headers=ada)
    assert blocked.status_code == 204
    blocks = client.put(f"/users/{public_id(client, ada)}/block", headers=cyd)
    assert blocks.status_code == 204
    for other in (bob, cyd):
        assert not seen(client, other, post_id)
        assert feed_ids(client, recipes_app(other)) == []
        assert listed(client, other) == []
    assert listed(client, dee) == [post_id]


def test_one_hidden_from_a_report_is_its_owner_s_only(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)
    with database.connect() as conn:
        conn.execute("UPDATE drawings SET hidden_at = now() WHERE id = %s", (post_id,))
    assert not seen(client, bob, post_id)
    assert feed_ids(client, recipes_app(bob)) == []
    assert listed(client, bob) == []
    # Its owner sees it as before, as every post hidden (ADR-0251).
    assert seen(client, ada, post_id)
    assert listed(client, ada) == [post_id]


def test_the_recipes_of_a_member_hidden_are_not_listed(
    client: TestClient,  # noqa: F811
    database: Database,  # noqa: F811
) -> None:
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    published(client, ada)
    with database.connect() as conn:
        conn.execute("UPDATE users SET hidden_at = now() WHERE username = 'ada'")
    assert listed(client, bob) == []


# --- «Community recipes» ---


def _four(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> tuple[Headers, list[str]]:
    """Four recipes of ada and bob, an hour apart: English breakfast,
    Italian first course, English first course, German dessert."""
    ada, bob = writer(client, "ada"), writer(client, "bob")
    ids = []
    for me, key, language, group in (
        (ada, "rc0000000001", "en", "breakfast"),
        (bob, "rc0000000002", "it", "first"),
        (ada, "rc0000000003", "en", "first"),
        (bob, "rc0000000004", "de", "desserts"),
    ):
        ids.append(published(client, me, key=key, language=language, group=group))
        wall.t += timedelta(hours=1)
    return signed_up(client, "cyd"), ids


def test_the_list_is_the_reader_s_language_first_then_the_latest(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    cyd, (en_old, it, en_new, de) = _four(client, wall)
    assert listed(client, cyd, language="it") == [it, de, en_new, en_old]
    assert listed(client, cyd, language="en") == [en_new, en_old, de, it]
    assert listed(client, cyd, language="de") == [de, en_new, it, en_old]
    # A language nobody wrote in, or none asked: the latest first.
    assert listed(client, cyd, language="fr") == [de, en_new, it, en_old]
    assert listed(client, cyd) == [de, en_new, it, en_old]


def test_the_list_is_of_one_group_when_asked(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    cyd, (en_old, it, en_new, de) = _four(client, wall)
    assert listed(client, cyd, group="first", language="it") == [it, en_new]
    assert listed(client, cyd, group="first", language="en") == [en_new, it]
    assert listed(client, cyd, group="breakfast") == [en_old]
    assert listed(client, cyd, group="desserts") == [de]
    assert listed(client, cyd, group="second") == []
    assert listed(client, cyd, group="snacks") == []
    for wrong in ({"group": "main"}, {"language": "italiano"}, {"cursor": "x"}):
        assert client.get("/recipes", params=wrong, headers=cyd).status_code == 422
    for limit in (0, 51):
        answer = client.get("/recipes", params={"limit": limit}, headers=cyd)
        assert answer.status_code == 422


@pytest.mark.parametrize("language", ["it", "en", None])
@pytest.mark.parametrize("limit", [1, 3])
def test_the_list_comes_a_page_at_a_time(
    client: TestClient,  # noqa: F811
    wall: WallClock,  # noqa: F811
    language: str | None,
    limit: int,
) -> None:
    cyd, _ = _four(client, wall)
    query: dict[str, Any] = {} if language is None else {"language": language}
    whole = listed(client, cyd, **query)
    assert len(whole) == 4
    pages: list[str] = []
    cursor: str | None = None
    for _ in range(5):
        params = {**query, "limit": limit}
        if cursor is not None:
            params["cursor"] = cursor
        page = client.get("/recipes", params=params, headers=cyd).json()
        pages += [one["id"] for one in page["recipes"]]
        cursor = page["next"]
        if cursor is None:
            break
    # Every recipe once, in the order of the whole list.
    assert pages == whole


def test_a_card_of_the_list_is_the_recipe_its_author_and_its_photos(
    client: TestClient,  # noqa: F811
) -> None:
    ada, bob = writer(client, "ada"), signed_up(client, "bob")
    post_id = published(client, ada)
    with_photo(client, ada, n=3)
    answer = client.get("/recipes", headers=bob).json()
    assert answer["next"] is None
    (card,) = answer["recipes"]
    assert set(card) == {"id", "published_at", "author", "recipe", "photos"}
    assert card["id"] == post_id
    assert card["author"] == {"public_id": public_id(client, ada), "username": "ada"}
    assert card["recipe"] == recipe()
    assert [photo["n"] for photo in card["photos"]] == [1, 3]
    # The list needs no word in the header: only a new app asks for it.
    assert listed(client, {**bob, READS_HEADER: TODAY_APP}) == [post_id]
