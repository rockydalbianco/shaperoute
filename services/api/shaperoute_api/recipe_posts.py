"""A member's own recipe as a post (TASK-564 part A, ADR-0442, docs/API.md,
«Recipe posts»).

A member writes a recipe on the phone, with its photos, ingredients and
steps, and publishes it: it is in the Feed, on their profile and in
«Community recipes» under MuW's own. It is a drawing without a run, as a gym
plan posted (plan_posts.py) and a stretching routine posted
(routine_posts.py), that carries the recipe (`drawings.recipe`, migration
0106): reactions, comments, reports, blocks and hiding follow every drawing
(drawings.drawing_seen_sql), so they hold for it with no table of its own.

The recipe is its name, its group, its servings, its times, the language it
was written in, its steps, and its ingredients of two kinds: so many grams
of a food of the app's table, by its key, or a line typed by hand. No number
of calories is ever kept: every phone counts them from its own table, on the
ingredients of the table only (ADR-0397). The API does not know the table,
so a newer app's food goes through. The name, the lines typed by hand and
the steps pass the filter of the comments (comment_filter.py).

It is always for everyone (the user's choice, 2026-12-05): there is no
visibility to send. Its photos are the drawing's, one to four, kept as those
of a post of photos only (photo_posts.py): it is published with its first
photo, and deleting its last one takes it back until the next. Its owner may
send it again changed: unlike a routine posted, the post then shows the
recipe as it is now.

An account publishes only after it accepted the rules of the recipes, once
(`users.recipe_rules_at`): without, 403. Only an app that says `recipes` in
X-MuW-Reads receives a recipe posted (reads.py): the lists carry it in
`recipe`, and its `source` is `recipe`. It never counts for the game, the
contests, the badges or the totals of a profile, which all start from runs.
"""

from __future__ import annotations

import math
import unicodedata
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Path, Query, Response
from psycopg.rows import DictRow
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, field_validator

from shaperoute_api.access import RateLimiter
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
    now_utc,
)
from shaperoute_api.activities import EPOCH, MICROSECOND, Key
from shaperoute_api.comment_filter import check_comment
from shaperoute_api.comments import CommentRejected
from shaperoute_api.db import Database
from shaperoute_api.drawing_photos import (
    MAX_UPLOADS_PER_MINUTE,
    TOO_MANY_PHOTOS,
    DrawingPhotoRequestBody,
    fitted_jpeg,
    store_photo,
)
from shaperoute_api.drawings import (
    MAX_PAGE_SIZE,
    PAGE_SIZE,
    AuthorBody,
    Connection,
    PhotoBody,
    _details,
    shown_sql,
)
from shaperoute_api.images import decode_image
from shaperoute_api.schemas import ErrorBody

MAX_NAME_LENGTH = 60
MAX_SERVINGS = 24
# A day: a dough left to rise, a broth left to simmer.
MAX_MINUTES = 1440
MAX_INGREDIENTS = 40
MAX_GRAMS = 5000
MAX_LINE_LENGTH = 80
MAX_STEPS = 30
MAX_STEP_LENGTH = 500
MAX_RECIPE_PHOTOS = 4
# A food of the app's table, as the phone names it: «usda-173904».
FOOD_KEY_PATTERN = r"^[a-z0-9][a-z0-9-]{0,39}$"
# A food the user added on their own phone («own-12», ownFoods.ts): no other
# phone has it, so the app sends it as a line typed by hand.
OWN_FOOD_PREFIX = "own-"
# The language of the app when the recipe was written: «it», «en».
LANGUAGE_PATTERN = r"^[a-z]{2}$"
# Where a page of «Community recipes» ended: whether its last recipe was in
# the language asked, when it was published, in microseconds, and its id.
RECIPES_CURSOR_PATTERN = r"^[01]-\d{1,17}-[0-9a-f]{32}$"
LINE_BREAK = "\n"

NO_RECIPE_POST = "No recipe posted with this key."
KEY_TAKEN = "Another post of yours has this key."
RULES_NEEDED = "Accept the rules of the recipes first: PUT /me/recipe-rules."
EMPTY = "It cannot be empty."
NOT_ONE_LINE = "It is one line of words: it cannot hold control characters."
NOT_TEXT = "It is lines of words: it cannot hold other control characters."
OWN_FOOD = "A food of your own is on your phone only: send it as a line typed by hand."

# The groups of the recipes, MuW's and the members' (TASK-563).
RecipeGroup = Literal["breakfast", "first", "second", "desserts", "snacks"]
RecipePlace = Annotated[
    int,
    Path(ge=1, le=MAX_RECIPE_PHOTOS, description="Its place, 1-4; 1 is the cover."),
]


def _one_line(value: str, limit: int) -> str:
    """The words as kept: without spaces at either end, on one line."""
    text = value.strip()
    if not text:
        raise ValueError(EMPTY)
    if len(text) > limit:
        raise ValueError(f"At most {limit} characters.")
    if any(unicodedata.category(c) == "Cc" for c in text):
        raise ValueError(NOT_ONE_LINE)
    return text


def _lines(value: str, limit: int) -> str:
    """The words as kept: their lines ended by "\\n" alone, without spaces
    at either end."""
    text = value.replace("\r\n", LINE_BREAK).replace("\r", LINE_BREAK).strip()
    if not text:
        raise ValueError(EMPTY)
    if len(text) > limit:
        raise ValueError(f"At most {limit} characters.")
    if any(unicodedata.category(c) == "Cc" and c != LINE_BREAK for c in text):
        raise ValueError(NOT_TEXT)
    return text


class FoodIngredientBody(BaseModel):
    """So many grams of a food of the app's table: counted by every phone."""

    model_config = ConfigDict(extra="forbid")

    key: str = Field(
        pattern=FOOD_KEY_PATTERN,
        description="The food's key in the app's table: `usda-173904`.",
    )
    grams: int = Field(
        ge=1,
        le=MAX_GRAMS,
        description="Whole grams, for all the servings of the recipe.",
    )

    @field_validator("key")
    @classmethod
    def _of_the_table(cls, key: str) -> str:
        if key.startswith(OWN_FOOD_PREFIX):
            raise ValueError(OWN_FOOD)
        return key


class TextIngredientBody(BaseModel):
    """An ingredient typed by hand, for a food the table does not have:
    shown as written, never counted."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(
        description=f"One line, 1 to {MAX_LINE_LENGTH} characters: «a pinch of salt»."
    )

    @field_validator("text")
    @classmethod
    def _a_line(cls, text: str) -> str:
        return _one_line(text, MAX_LINE_LENGTH)


class RecipeBody(BaseModel):
    """A recipe as its post carries it, `RecipePosted` of shared-types. No
    number of calories: one sent is refused, as any field not listed."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(description=f"One line, 1 to {MAX_NAME_LENGTH} characters.")
    group: RecipeGroup
    servings: int = Field(
        ge=1, le=MAX_SERVINGS, description="How many the ingredients are for."
    )
    prep_min: int | None = Field(
        default=None,
        ge=0,
        le=MAX_MINUTES,
        description="Minutes of preparation; null: not said.",
    )
    cook_min: int | None = Field(
        default=None,
        ge=0,
        le=MAX_MINUTES,
        description="Minutes of cooking; null: not said.",
    )
    language: str = Field(
        pattern=LANGUAGE_PATTERN,
        description=(
            "The language it is written in, the app's when it was written: `it`."
            " It is never translated; «Community recipes» shows first those in"
            " the reader's language."
        ),
    )
    ingredients: list[FoodIngredientBody | TextIngredientBody] = Field(
        min_length=1,
        max_length=MAX_INGREDIENTS,
        description=(
            "In order, each a food of the table with its grams or a line typed"
            f" by hand; 1 to {MAX_INGREDIENTS}."
        ),
    )
    steps: list[str] = Field(
        min_length=1,
        max_length=MAX_STEPS,
        description=(
            f"In order, 1 to {MAX_STEPS}, each 1 to {MAX_STEP_LENGTH} characters."
        ),
    )

    @field_validator("name")
    @classmethod
    def _a_name(cls, name: str) -> str:
        return _one_line(name, MAX_NAME_LENGTH)

    @field_validator("steps")
    @classmethod
    def _each_step(cls, steps: list[str]) -> list[str]:
        return [_lines(step, MAX_STEP_LENGTH) for step in steps]

    def written(self) -> list[str]:
        """What its owner wrote in words: the name, the lines typed by hand
        and the steps, for the filter."""
        typed = [
            item.text
            for item in self.ingredients
            if isinstance(item, TextIngredientBody)
        ]
        return [self.name, *typed, *self.steps]


class RecipePostRequestBody(BaseModel):
    """PUT /me/recipe-posts/{key}: the post as it should be now:
    packages/shared-types/fixtures/recipe-post-request.json. Who sees it is
    not said: always everyone."""

    model_config = ConfigDict(extra="forbid")

    recipe: RecipeBody = Field(
        description=(
            "The recipe as the post shows it. Sent again, the post shows the"
            " one sent last."
        )
    )


class MyRecipePostBody(BaseModel):
    """A recipe posted as its owner has it:
    packages/shared-types/fixtures/my-recipe-post.json."""

    key: str
    """The phone's, as in the address."""
    id: UUID
    """What the others open it with: GET /drawings/{id}."""
    published_at: datetime | None
    """When the others could first see it: with its first photo; null while
    it has none, and nobody but its owner finds it."""
    recipe: dict[str, Any]
    """As it was sent last: `RecipePosted`."""
    photos: list[PhotoBody]
    """By place, 1 to 4: the first is the cover."""


class CommunityRecipeBody(BaseModel):
    """A recipe of «Community recipes»: the post's id, its author, the recipe
    whole and its photos, so a card counts its calories on the phone."""

    id: UUID
    """The post's: GET /drawings/{id}, its reactions and its comments."""
    published_at: datetime
    author: AuthorBody
    recipe: dict[str, Any]
    photos: list[PhotoBody]


class CommunityRecipesBody(BaseModel):
    """GET /recipes: a page of the recipes published:
    packages/shared-types/fixtures/community-recipes.json."""

    recipes: list[CommunityRecipeBody]
    next: str | None
    """`cursor` of the next page, with the same `language` and `group`;
    null: the last one."""


class RecipeRulesBody(BaseModel):
    """GET and PUT /me/recipe-rules: when the account accepted the rules of
    the recipes; null: never, and it cannot publish one yet."""

    accepted_at: datetime | None


# A drawing that is a recipe posted.
RECIPE_POST_SQL = "recipe IS NOT NULL"
_MY_COLUMNS = "key, id, published_at, recipe"
# The post of the account with this key, locked until the transaction ends.
POST_OF_KEY = (
    "SELECT id, published_at FROM drawings"
    f" WHERE user_id = %s AND key = %s AND {RECIPE_POST_SQL} FOR UPDATE"
)
# 1 for a recipe in the language asked, 0 for the others: those come first.
_IN_LANGUAGE_SQL = "(d.recipe ->> 'language' = %(language)s)::int"


def _body(conn: Connection, row: DictRow, owner: int) -> MyRecipePostBody:
    photos = _details(conn, [row["id"]], owner).photos
    return MyRecipePostBody(
        key=row["key"],
        id=row["id"],
        published_at=row["published_at"],
        recipe=row["recipe"],
        photos=photos.get(row["id"], []),
    )


def _post(conn: Connection, user_id: int, key: str) -> MyRecipePostBody | None:
    row = conn.execute(
        f"SELECT {_MY_COLUMNS} FROM drawings"
        f" WHERE user_id = %s AND key = %s AND {RECIPE_POST_SQL}",
        (user_id, key),
    ).fetchone()
    return None if row is None else _body(conn, row, user_id)


def _cursor(row: DictRow) -> str:
    micros = (row["published_at"] - EPOCH) // MICROSECOND
    return f"{row['in_language']}-{micros}-{row['id'].hex}"


@dataclass
class RecipePosts:
    """The recipes posted, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime] = now_utc

    def rules(self, user_id: int) -> RecipeRulesBody:
        """When the account accepted the rules of the recipes, if it did."""
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT recipe_rules_at FROM users WHERE id = %s", (user_id,)
            ).fetchone()
        return RecipeRulesBody(
            accepted_at=None if row is None else row["recipe_rules_at"]
        )

    def accept_rules(self, user_id: int) -> RecipeRulesBody:
        """The rules accepted now; already accepted: when they first were."""
        with self.database.connect() as conn:
            row = conn.execute(
                "UPDATE users SET recipe_rules_at = coalesce(recipe_rules_at, %s)"
                " WHERE id = %s RETURNING recipe_rules_at",
                (self.now(), user_id),
            ).fetchone()
        return RecipeRulesBody(
            accepted_at=None if row is None else row["recipe_rules_at"]
        )

    def mine(self, user_id: int, key: str) -> MyRecipePostBody | None:
        """The account's recipe posted with this key; None: no such post."""
        with self.database.connect() as conn:
            return _post(conn, user_id, key)

    def keep(
        self, user_id: int, key: str, body: RecipePostRequestBody
    ) -> MyRecipePostBody:
        """The post as `body` wants it, made the first time and waiting for
        its first photo; then the recipe sent replaces the one before. 422
        comment_rejected for words the filter refuses, 403 before the rules
        are accepted, 409 when another post of the account has the key."""
        for words in body.recipe.written():
            reason = check_comment(words)
            if reason is not None:
                raise CommentRejected(reason)
        recipe = body.recipe.model_dump(mode="json")
        now = self.now()
        with self.database.connect() as conn:
            accepted = conn.execute(
                "SELECT 1 FROM users WHERE id = %s AND recipe_rules_at IS NOT NULL",
                (user_id,),
            ).fetchone()
            if accepted is None:
                raise AccountError(403, "http_error", RULES_NEEDED)
            row = conn.execute(
                "INSERT INTO drawings (user_id, key, title, visibility,"
                " description, track, trackless, published_at, updated_at, recipe)"
                " VALUES (%s, %s, NULL, 'everyone', NULL, NULL, true, NULL, %s, %s)"
                " ON CONFLICT (user_id, key) DO UPDATE"
                " SET recipe = EXCLUDED.recipe, updated_at = EXCLUDED.updated_at"
                # A post of photos, of a night, of a plan or of a routine that
                # took this key is not turned into a recipe.
                f" WHERE drawings.{RECIPE_POST_SQL} RETURNING {_MY_COLUMNS}",
                (user_id, key, now, Jsonb(recipe)),
            ).fetchone()
            if row is None:
                raise AccountError(409, "http_error", KEY_TAKEN)
            return _body(conn, row, user_id)

    def remove(self, user_id: int, key: str) -> None:
        """Off the Feed, the profile and «Community recipes», with its
        photos, reactions, comments and reports; the second time changes
        nothing. A copy someone saved stays on their phone."""
        with self.database.connect() as conn:
            conn.execute(
                "DELETE FROM drawings WHERE user_id = %s AND key = %s"
                f" AND {RECIPE_POST_SQL}",
                (user_id, key),
            )

    def put_photo(
        self, user_id: int, key: str, n: int, image: bytes
    ) -> MyRecipePostBody | None:
        """The photo in place `n`; None: no such post. The first one
        publishes the recipe."""
        photo = fitted_jpeg(image)
        now = self.now()
        with self.database.connect() as conn:
            found = conn.execute(POST_OF_KEY, (user_id, key)).fetchone()
            if found is None:
                return None
            store_photo(conn, found["id"], n, photo, now)
            if found["published_at"] is None:
                conn.execute(
                    "UPDATE drawings SET published_at = %s WHERE id = %s",
                    (now, found["id"]),
                )
            return _post(conn, user_id, key)

    def remove_photo(self, user_id: int, key: str, n: int) -> bool:
        """Place `n` empty, or empty already: the same; False: no such post.
        Its last photo gone, nobody but its owner sees it until the next."""
        with self.database.connect() as conn:
            found = conn.execute(POST_OF_KEY, (user_id, key)).fetchone()
            if found is None:
                return False
            conn.execute(
                "DELETE FROM drawing_photos WHERE drawing_id = %s AND n = %s",
                (found["id"], n),
            )
            conn.execute(
                "UPDATE drawings SET published_at = NULL WHERE id = %s"
                " AND NOT EXISTS (SELECT 1 FROM drawing_photos p"
                " WHERE p.drawing_id = drawings.id)",
                (found["id"],),
            )
        return True

    def community(
        self,
        viewer_id: int,
        language: str | None = None,
        group: str | None = None,
        limit: int = PAGE_SIZE,
        cursor: str | None = None,
    ) -> CommunityRecipesBody:
        """A page of «Community recipes» as `viewer_id` sees it: the recipes
        published, never one hidden nor of someone a block keeps apart,
        either way (drawings.shown_sql, as the Feed). Those written in
        `language` first, then the others, and among each the last
        published first; of `group` only, when one is asked."""
        values: dict[str, Any] = {
            "viewer": viewer_id,
            # No language asked: none comes first, the last published does.
            "language": language or "",
            "limit": limit + 1,
        }
        where = f"d.{RECIPE_POST_SQL} AND {shown_sql('%(viewer)s')}"
        if group is not None:
            where += " AND d.recipe ->> 'group' = %(group)s"
            values["group"] = group
        if cursor is not None:
            in_language, micros, drawing_id = cursor.split("-")
            where += (
                f" AND ({_IN_LANGUAGE_SQL}, d.published_at, d.id)"
                " < (%(in_language)s::int, %(at)s::timestamptz, %(id)s::uuid)"
            )
            values |= {
                "in_language": int(in_language),
                "at": EPOCH + int(micros) * MICROSECOND,
                "id": UUID(drawing_id),
            }
        with self.database.connect() as conn:
            rows = conn.execute(
                "SELECT d.id, d.published_at, d.recipe, u.public_id, u.username,"
                f" {_IN_LANGUAGE_SQL} AS in_language"
                " FROM drawings d JOIN users u ON u.id = d.user_id"
                f" WHERE {where}"
                " ORDER BY in_language DESC, d.published_at DESC, d.id DESC"
                " LIMIT %(limit)s",
                values,
            ).fetchall()
            page, more = rows[:limit], len(rows) > limit
            photos = _details(conn, [row["id"] for row in page], viewer_id).photos
        return CommunityRecipesBody(
            recipes=[
                CommunityRecipeBody(
                    id=row["id"],
                    published_at=row["published_at"],
                    author=AuthorBody(
                        public_id=row["public_id"], username=row["username"]
                    ),
                    recipe=row["recipe"],
                    photos=photos.get(row["id"], []),
                )
                for row in page
            ],
            next=_cursor(page[-1]) if more else None,
        )


# --- The endpoints ---


def recipe_posts_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> RecipePosts:
    """In the database of the accounts, on the same clock."""
    return RecipePosts(accounts.database, accounts.now)


Posts = Annotated[RecipePosts, Depends(recipe_posts_of)]
Me = Annotated[UserBody, Depends(current_user)]


def recipe_post_routes() -> APIRouter:
    router = APIRouter(tags=["recipe posts"], responses=ACCOUNT_ERRORS)
    # Per account, as the photos of a post of photos only.
    uploads = RateLimiter(MAX_UPLOADS_PER_MINUTE)
    unknown: dict[int | str, dict[str, object]] = {404: {"model": ErrorBody}}

    @router.get("/me/recipe-rules")
    def my_recipe_rules(posts: Posts, user: Me) -> RecipeRulesBody:
        return posts.rules(user.id)

    # «I accept», once: sent again, the date of the first time stays.
    @router.put("/me/recipe-rules")
    def accept_recipe_rules(posts: Posts, user: Me) -> RecipeRulesBody:
        return posts.accept_rules(user.id)

    @router.get("/me/recipe-posts/{key}", responses=unknown)
    def my_recipe_post(key: Key, posts: Posts, user: Me) -> MyRecipePostBody:
        found = posts.mine(user.id, key)
        if found is None:
            raise HTTPException(404, NO_RECIPE_POST)
        return found

    # The whole recipe every time: the app may send it again after a phone
    # without network, and the second time is the same post.
    @router.put(
        "/me/recipe-posts/{key}",
        responses={403: {"model": ErrorBody}, 409: {"model": ErrorBody}},
    )
    def keep_recipe_post(
        key: Key, body: RecipePostRequestBody, posts: Posts, user: Me
    ) -> MyRecipePostBody:
        return posts.keep(user.id, key, body)

    @router.delete("/me/recipe-posts/{key}", status_code=204)
    def remove_recipe_post(key: Key, posts: Posts, user: Me) -> Response:
        posts.remove(user.id, key)
        return Response(status_code=204)

    # A plain def: reducing a photo takes a moment, in a thread of its own.
    @router.put("/me/recipe-posts/{key}/photos/{n}", responses=unknown)
    def put_photo(
        key: Key,
        n: RecipePlace,
        body: DrawingPhotoRequestBody,
        posts: Posts,
        user: Me,
    ) -> MyRecipePostBody:
        wait = uploads.wait_s(str(user.id))
        if wait > 0:
            raise AccountError(
                429, "too_many_requests", TOO_MANY_PHOTOS, math.ceil(wait)
            )
        found = posts.put_photo(user.id, key, n, decode_image(body.image))
        if found is None:
            raise HTTPException(404, NO_RECIPE_POST)
        return found

    @router.delete(
        "/me/recipe-posts/{key}/photos/{n}", status_code=204, responses=unknown
    )
    def remove_photo(key: Key, n: RecipePlace, posts: Posts, user: Me) -> Response:
        if not posts.remove_photo(user.id, key, n):
            raise HTTPException(404, NO_RECIPE_POST)
        return Response(status_code=204)

    @router.get("/recipes")
    def community_recipes(
        posts: Posts,
        user: Me,
        language: Annotated[
            str | None,
            Query(
                pattern=LANGUAGE_PATTERN,
                description="The reader's language: its recipes come first.",
            ),
        ] = None,
        group: Annotated[
            RecipeGroup | None, Query(description="Only the recipes of this group.")
        ] = None,
        limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = PAGE_SIZE,
        cursor: Annotated[str | None, Query(pattern=RECIPES_CURSOR_PATTERN)] = None,
    ) -> CommunityRecipesBody:
        return posts.community(user.id, language, group, limit, cursor)

    return router


def install_recipe_posts(app: FastAPI) -> None:
    """The recipes posted; after install_accounts, which sets the database
    and the errors, install_drawings, whose readers show them, and
    install_comments, which answers CommentRejected."""
    app.include_router(recipe_post_routes())
