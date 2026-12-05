"""The days of skiing of a season, one by one (TASK-549 part A, ADR-0433).

GET /me/ski-days?from=YYYY-MM-DD&to=YYYY-MM-DD: the account's own days of
skiing that began between the two days (both counted, by UTC), the latest
first, published or not: «Days» of the ski mode lists them all, not only
the posts (the user's choice of 2026-12-03). Each with its resort and snow
(TASK-406 part D1), the sums of its lifts and descents as the phone sent
them (`ski_parts`, ski_day_parts.py; none for a day saved before them) and,
when the day has a post, the post's id, who sees it and its first photos.

The photos are the post's (drawing_photos.py): the server keeps them only
while others can see the post, so a day only its owner sees has none here,
as in My activities. Only the asker's own days; at most MAX_DAYS, the
latest. The route is on the router of GET /me/ski-season (ski_season.py).
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Mapping, Sequence
from datetime import date, datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from shaperoute_api.accounts import Accounts, UserBody, accounts_of, current_user
from shaperoute_api.drawings import PhotoBody, in_order, photo_url
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.ski_day_parts import StoredPartBody, stored_parts
from shaperoute_api.ski_days import SNOW_TYPES, SkiDayResortBody, SnowType
from shaperoute_api.ski_season import PARTS_COLUMN, season_bounds, vertical_of

# More days than a winter has: the latest are given.
MAX_DAYS = 400
# The photos of a day in the list: the rest are on its post.
PHOTOS_SHOWN = 3

Visibility = Literal["everyone", "followers", "only_me"]


class SkiDayPostBody(BaseModel):
    """The post of a day: what the list shows of it."""

    id: UUID
    visibility: Visibility
    """«only_me»: the day is not published."""
    photos: list[PhotoBody]
    """The first PHOTOS_SHOWN, in the post's order."""
    photo_count: int = Field(ge=0)


class SkiSeasonDayBody(BaseModel):
    """A day of skiing: one of `days` in
    packages/shared-types/fixtures/ski-season-days.json."""

    key: str
    """The key the phone gave the run, as in /me/activities."""
    started_at: datetime
    distance_m: int = Field(ge=0)
    duration_s: int = Field(ge=0)
    place: str | None
    resort: SkiDayResortBody | None
    snow: SnowType | None
    has_parts: bool
    """The phone sent its lifts and descents: the numbers below are theirs;
    false, they are 0 and null."""
    vertical_m: float = Field(ge=0)
    skied_m: float = Field(ge=0)
    descents: int = Field(ge=0)
    lifts: int = Field(ge=0)
    top_mps: float | None
    moving_s: float = Field(ge=0)
    post: SkiDayPostBody | None
    """Null for a day without a post."""


class SkiSeasonDaysBody(BaseModel):
    """packages/shared-types/fixtures/ski-season-days.json."""

    from_day: date = Field(serialization_alias="from")
    to_day: date = Field(serialization_alias="to")
    days: list[SkiSeasonDayBody]
    """The latest first; at most MAX_DAYS."""


def day_of(
    row: Mapping[str, Any],
    parts: Sequence[StoredPartBody],
    post: SkiDayPostBody | None,
) -> SkiSeasonDayBody:
    """A day from its row, its parts and its post."""
    descents = [part for part in parts if part.kind == "descent"]
    tops = [part.top_mps for part in descents if part.top_mps is not None]
    snow = row["snow"] if row["snow"] in SNOW_TYPES else None
    resort = (
        SkiDayResortBody(id=row["resort_id"], name=row["resort_name"])
        if row["resort_id"] is not None
        else None
    )
    return SkiSeasonDayBody(
        key=row["key"],
        started_at=row["started_at"],
        distance_m=row["distance_m"],
        duration_s=row["duration_s"],
        place=row["place"],
        resort=resort,
        snow=snow,
        has_parts=bool(parts),
        vertical_m=round(vertical_of(parts), 1),
        skied_m=round(sum(part.metres for part in descents), 1),
        descents=len(descents),
        lifts=len(parts) - len(descents),
        top_mps=max(tops) if tops else None,
        moving_s=round(sum(part.moving_s for part in parts), 1),
        post=post,
    )


def posts_of(
    drawings: Sequence[Mapping[str, Any]],
    photo_rows: Sequence[Mapping[str, Any]],
) -> dict[UUID, SkiDayPostBody]:
    """The posts of `drawings` (id, visibility, item_order) with their
    photos (drawing_id, n, width, height, updated_at), in each post's
    order."""
    photos: dict[UUID, list[PhotoBody]] = defaultdict(list)
    for row in photo_rows:
        photos[row["drawing_id"]].append(
            PhotoBody(
                n=row["n"],
                url=photo_url(row["drawing_id"], row["n"], row["updated_at"]),
                width=row["width"],
                height=row["height"],
            )
        )
    posts: dict[UUID, SkiDayPostBody] = {}
    for drawing in drawings:
        mine = photos[drawing["id"]]
        if drawing["item_order"] is not None:
            mine, _ = in_order(drawing["item_order"], mine)
        posts[drawing["id"]] = SkiDayPostBody(
            id=drawing["id"],
            visibility=drawing["visibility"],
            photos=mine[:PHOTOS_SHOWN],
            photo_count=len(mine),
        )
    return posts


def add_ski_days_route(router: APIRouter) -> None:
    """GET /me/ski-days on `router` (ski_season_routes)."""

    @router.get(
        "/me/ski-days",
        responses={422: {"model": ErrorBody}},
        response_model_by_alias=True,
    )
    def ski_days(
        from_day: Annotated[date, Query(alias="from")],
        to_day: Annotated[date, Query(alias="to")],
        accounts: Annotated[Accounts, Depends(accounts_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> SkiSeasonDaysBody:
        since, until = season_bounds(from_day, to_day)
        with accounts.database.connect() as conn:
            rows: list[Mapping[str, Any]] = conn.execute(
                "SELECT r.key, r.started_at, r.distance_m, r.duration_s, r.place,"
                f" r.snow, {PARTS_COLUMN}, s.id AS resort_id, s.name AS resort_name,"
                " d.id AS drawing_id"
                " FROM runs r"
                " LEFT JOIN run_stats rs ON rs.run_id = r.id"
                " LEFT JOIN ski_resorts s ON s.id = r.ski_resort_id"
                " LEFT JOIN drawings d ON d.run_id = r.id"
                " WHERE r.user_id = %s AND r.activity = 'skiing'"
                " AND r.started_at >= %s AND r.started_at < %s"
                " ORDER BY r.started_at DESC, r.id DESC LIMIT %s",
                (user.id, since, until, MAX_DAYS),
            ).fetchall()
            ids = [row["drawing_id"] for row in rows if row["drawing_id"] is not None]
            drawings: list[Mapping[str, Any]] = []
            photo_rows: list[Mapping[str, Any]] = []
            if ids:
                drawings = conn.execute(
                    "SELECT id, visibility, item_order FROM drawings"
                    " WHERE id = ANY(%s)",
                    (ids,),
                ).fetchall()
                photo_rows = conn.execute(
                    "SELECT drawing_id, n, width, height, updated_at"
                    " FROM drawing_photos WHERE drawing_id = ANY(%s) ORDER BY n",
                    (ids,),
                ).fetchall()
        posts = posts_of(drawings, photo_rows)
        return SkiSeasonDaysBody(
            from_day=from_day,
            to_day=to_day,
            days=[
                day_of(
                    row,
                    stored_parts(row["stats"]),
                    posts.get(row["drawing_id"]),
                )
                for row in rows
            ],
        )
