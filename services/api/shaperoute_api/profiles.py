"""The profile of an account (TASK-116, ADR-0128, docs/API.md, «Profile»).

PATCH /me changes the username and the bio of who sends it: the same rule
for the username as when signing up, unique whatever the case; a bio of at
most MAX_BIO_LENGTH characters. A value refused is told in words, for the
app to show as it is.

GET /users/{public_id} is the profile as every member sees it: username,
bio, picture (profile_photos.py), number of drawings published
(drawings.py), how many it follows and how many follow it, and where the one
who asks stands towards it (follows.py); since TASK-324 its totals: metres,
climb and reactions received (profile_totals.py); since TASK-368 its
personal bests (profile_bests.py); since TASK-397 its VO₂ max, with its
owner's yes (vo2max.py); since TASK-385 E its levels at the gym
(gym_levels.py); since TASK-423 E the prizes of the shape game its owner
chose to show (game_prizes_api.py), nothing by default. Never the email, the role, the
internal id or when the account was made. It needs the token of an account:
what members share is for members, as the feed (ADR-0114, point 4). The id
is the random `public_id` of the account, not `id`: a sequence would let
anyone walk every profile and count the accounts. Between two members a
block keeps apart (TASK-121, moderation.py) it is 404, as for nobody.
"""

from __future__ import annotations

import base64
import re
import unicodedata
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from psycopg import errors as pg_errors
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    SerializerFunctionWrapHandler,
    model_serializer,
)

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    NOT_SIGNED_IN,
    USER_COLUMNS,
    USERNAME_PATTERN,
    USERNAME_TAKEN,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    contest_wins_sql,
    current_user,
    now_utc,
)
from shaperoute_api.avatars import big_avatar_url
from shaperoute_api.badges import (
    Badge,
    badges_sql,
    match_sports_sql,
    plays_matches_sql,
    reads_court_badges,
    reads_golf_badges,
)
from shaperoute_api.db import Database
from shaperoute_api.drawings import published_count_sql
from shaperoute_api.follows import (
    FollowState,
    apart_sql,
    follow_state_sql,
    followers_count_sql,
    following_count_sql,
    reads_photo_urls,
)
from shaperoute_api.game_prizes_api import ShownBody, shown_prizes
from shaperoute_api.gym_leaderboard import gym_wins_sql
from shaperoute_api.gym_levels import GymLevelBody, gym_levels_sql
from shaperoute_api.profile_bests import PersonalBestBody, personal_bests_sql
from shaperoute_api.profile_totals import (
    climb_total_sql,
    distance_total_sql,
    reactions_received_sql,
)
from shaperoute_api.schemas import ErrorBody
from shaperoute_api.vo2max import Vo2MaxBody, shown, since_of, vo2max_sql

MAX_BIO_LENGTH = 160

USERNAME_RULE = "A username is 3 to 20 letters, digits, _ or . (no spaces)."
BIO_TOO_LONG = f"A bio is at most {MAX_BIO_LENGTH} characters."
BIO_NOT_TEXT = "A bio is words and new lines: it cannot hold control characters."
NO_PROFILE = "No profile with this id."


class EditProfileRequestBody(BaseModel):
    """PATCH /me: only what changes. A field left out, or null, stays as it
    is; an empty bio takes the bio away."""

    model_config = ConfigDict(extra="forbid")

    username: str | None = Field(
        default=None,
        description="3 to 20 letters, digits, _ or .; unique whatever the case.",
    )
    bio: str | None = Field(
        default=None, description=f"At most {MAX_BIO_LENGTH} characters."
    )


# The sports of a match, as match_sports gives them (badges.ALL_MATCH_SPORTS).
MatchSportName = Literal["football", "futsal", "basketball", "tennis", "padel"]
# And golf, for an app that says 'golf_badges' (TASK-552 part G5).
PlayedSportName = Literal["football", "futsal", "basketball", "tennis", "padel", "golf"]


class PublicProfileBody(BaseModel):
    """What every member sees of an account:
    packages/shared-types/fixtures/public-profile.json. Never the email."""

    public_id: UUID
    username: str
    bio: str
    photo: str | None = Field(
        description=(
            "The square JPEG of the picture in base64; null without one, and"
            " for an app that says 'photo_urls' in X-MuW-Reads."
        )
    )
    photo_url: str | None = Field(
        default=None,
        description=(
            "Where the same picture is read, /users/{public_id}/photo?v=…&side=256:"
            " a new picture has a new address. Null without one (TASK-556,"
            " ADR-0440)."
        ),
    )
    drawings: int = Field(description="The drawings it published.")
    # Only the requests accepted count (TASK-211, ADR-0173).
    followers: int = Field(description="How many follow it.")
    following: int = Field(description="How many it follows.")
    follow: FollowState = Field(
        description="Where the one who asks stands towards it; none on its own."
    )
    contest_wins: int = Field(
        description="The contests it won (TASK-299): the «Winner» badge."
    )
    # The totals (TASK-324, ADR-0284): of every run, private ones too, the
    # user's choice; only the sums, never a run.
    distance_m: int = Field(description="The metres of all its runs.")
    climb_m: int = Field(description="The metres climbed in all its runs that know it.")
    reactions: int = Field(
        description="The reactions others left on its drawings the one who asks sees."
    )
    # The badges (TASK-341, ADR-0294): decided here, of the drawings the one
    # who asks sees; «Winner» is contest_wins.
    badges: list[Badge] = Field(
        description="The badges it earned, in a fixed order; [] without one."
    )
    # Its owner recorded a match (TASK-552 part G3): its own «Badges» shows
    # the badges of a match. Only to its owner.
    plays_matches: bool | None = Field(
        default=None,
        description="To its owner, whether it recorded a match; null to others.",
    )
    # The sports of its matches (TASK-552 part G4): its own «Badges» shows
    # the badges of each. Only to its owner, and only for an app that says
    # 'court_badges' in X-MuW-Reads: left out of the answer otherwise.
    match_sports: list[PlayedSportName] | None = Field(
        default=None,
        description=(
            "To its owner, for an app that says 'court_badges' or"
            " 'golf_badges' in X-MuW-Reads: the sports of the matches it"
            " recorded, published or not, and 'golf' with 'golf_badges'."
            " Left out otherwise."
        ),
    )
    # The personal bests (TASK-368, ADR-0312): of every run, private ones
    # too, the user's choice; the run opens only for who may see it.
    personal_bests: list[PersonalBestBody] = Field(
        description="On foot, then by bike, by distance; [] without one."
    )
    # The VO₂ max (TASK-397, ADR-0332): only with its owner's yes.
    vo2max: Vo2MaxBody | None = Field(
        description="Of Health, else estimated from the running bests; null"
        " without the yes or without either."
    )
    # The levels at the gym (TASK-385 E, ADR-0327): of every workout, private
    # ones too, the user's choice; only figure, exercise and value.
    gym_levels: list[GymLevelBody] = Field(
        description="The highest level first, then as the catalog; [] without one."
    )
    # The prizes of the shape game (TASK-423 E, ADR-0351): only those its
    # owner chose and still has; an app before E does not read it.
    game_prizes: ShownBody | None = Field(
        default=None,
        description="The frame, title and up to 3 badges chosen; null when"
        " nothing is.",
    )

    @model_serializer(mode="wrap")
    def _without_match_sports(self, handler: SerializerFunctionWrapHandler):
        # No return type, so the answer's schema stays the profile's own
        # fields. Without `court_badges` or to anyone else the answer is the
        # one of before (TASK-552 part G4).
        answer: dict[str, Any] = handler(self)
        if answer.get("match_sports") is None:
            answer.pop("match_sports", None)
        return answer


def checked_username(value: str) -> str:
    """The username as kept, or 422 saying the rule."""
    username = value.strip()
    if re.fullmatch(USERNAME_PATTERN, username) is None:
        raise AccountError(422, "invalid_request", USERNAME_RULE)
    return username


def checked_bio(value: str) -> str:
    """The bio as kept: without spaces at either end, with "\\n" for every
    way of ending a line; or 422 saying what is wrong with it."""
    bio = value.replace("\r\n", "\n").replace("\r", "\n").strip()
    if len(bio) > MAX_BIO_LENGTH:
        raise AccountError(422, "invalid_request", BIO_TOO_LONG)
    if any(unicodedata.category(c) == "Cc" and c != "\n" for c in bio):
        raise AccountError(422, "invalid_request", BIO_NOT_TEXT)
    return bio


@dataclass
class Profiles:
    """The profiles of the accounts in the database."""

    database: Database
    now: Callable[[], datetime] = now_utc

    def edit(self, user_id: int, body: EditProfileRequestBody) -> UserBody:
        """The account with what `body` changes; 409 for a username taken."""
        username = None if body.username is None else checked_username(body.username)
        bio = None if body.bio is None else checked_bio(body.bio)
        try:
            with self.database.connect() as conn:
                row = conn.execute(
                    "UPDATE users SET username = COALESCE(%s, username),"
                    " bio = COALESCE(%s, bio)"
                    f" WHERE id = %s RETURNING {USER_COLUMNS}",
                    (username, bio, user_id),
                ).fetchone()
        except pg_errors.UniqueViolation:
            # Only the username can clash: another account has it, in any case.
            raise AccountError(409, "username_taken", USERNAME_TAKEN) from None
        if row is None:
            # The account was deleted between its token and this change.
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN)
        return UserBody.model_validate(row)

    def public(
        self,
        viewer_id: int,
        public_id: str,
        photo_urls: bool = False,
        court_badges: bool = False,
        golf_badges: bool = False,
    ) -> PublicProfileBody | None:
        """The profile with this id as `viewer_id` sees it, or None: unknown,
        or not an id at all. With `photo_urls` the picture goes as an address
        only, and no JPEG is read (ADR-0440). With `court_badges` the badges
        of basketball, tennis and padel and, to its owner, `match_sports`
        (TASK-552 part G4); with `golf_badges` those of golf, and golf in
        `match_sports` (TASK-552 part G5)."""
        try:
            wanted = UUID(public_id)
        except ValueError:
            return None
        now = self.now()
        # Without `court_badges` no placeholder: the query of before.
        said = court_badges or golf_badges
        sports = match_sports_sql("u.id", "%s", golf_badges) if said else "NULL::text[]"
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT u.id, u.public_id, u.username, u.bio,"
                f" {'NULL::bytea AS jpeg' if photo_urls else 'p.jpeg'},"
                " p.updated_at AS photo_at,"
                # Only the runs published, and those the viewer may see
                # (TASK-117, TASK-208, ADR-0114 point 4).
                f" {published_count_sql('u.id', '%s')} AS drawings,"
                f" {followers_count_sql('u.id')} AS followers,"
                f" {following_count_sql('u.id')} AS following,"
                f" {follow_state_sql('%s', 'u.id')} AS follow,"
                # The monthly leaderboards at the gym make a «Winner» too
                # (TASK-385 F, the user's choice of 2026-11-06).
                f" ({contest_wins_sql('u.id')} + {gym_wins_sql('u.id')})"
                " AS contest_wins,"
                f" {distance_total_sql('u.id')} AS distance_m,"
                f" {climb_total_sql('u.id')} AS climb_m,"
                f" {reactions_received_sql('u.id', '%s')} AS reactions,"
                f" {badges_sql('u.id', '%s', court_badges, golf_badges)} AS badges,"
                f" {plays_matches_sql('u.id', '%s')} AS plays_matches,"
                f" {sports} AS match_sports,"
                f" {personal_bests_sql('u.id', '%s')} AS personal_bests,"
                f" {vo2max_sql('u.id', '%s')} AS vo2max,"
                f" {gym_levels_sql('u.id')} AS gym_levels"
                " FROM users u LEFT JOIN profile_photos p ON p.user_id = u.id"
                " WHERE u.public_id = %s"
                # Across a block the profile is not there (TASK-121).
                f" AND NOT {apart_sql('%s', 'u.id')}",
                (viewer_id,) * (9 if said else 8) + (since_of(now), wanted, viewer_id),
            ).fetchone()
            prizes = None if row is None else shown_prizes(conn, int(row["id"]))
        if row is None:
            return None
        jpeg = row["jpeg"]
        vo2max = row["vo2max"]
        return PublicProfileBody(
            public_id=row["public_id"],
            username=row["username"],
            bio=row["bio"],
            photo=None if jpeg is None else base64.b64encode(jpeg).decode("ascii"),
            photo_url=(
                None
                if row["photo_at"] is None
                else big_avatar_url(row["public_id"], row["photo_at"])
            ),
            drawings=row["drawings"],
            followers=row["followers"],
            following=row["following"],
            follow=row["follow"],
            contest_wins=row["contest_wins"],
            distance_m=row["distance_m"],
            climb_m=row["climb_m"],
            reactions=row["reactions"],
            badges=row["badges"],
            plays_matches=row["plays_matches"],
            match_sports=row["match_sports"],
            personal_bests=row["personal_bests"],
            vo2max=shown(vo2max, now.date()) if vo2max["show"] else None,
            gym_levels=row["gym_levels"],
            game_prizes=prizes,
        )


def profiles_of(accounts: Annotated[Accounts, Depends(accounts_of)]) -> Profiles:
    """In the database of the accounts, on their clock."""
    return Profiles(accounts.database, accounts.now)


def profile_routes() -> APIRouter:
    router = APIRouter(tags=["profile"], responses=ACCOUNT_ERRORS)

    @router.patch("/me")
    def edit_me(
        body: EditProfileRequestBody,
        profiles: Annotated[Profiles, Depends(profiles_of)],
        user: Annotated[UserBody, Depends(current_user)],
    ) -> UserBody:
        return profiles.edit(user.id, body)

    @router.get("/users/{public_id}", responses={404: {"model": ErrorBody}})
    def profile(
        public_id: str,
        profiles: Annotated[Profiles, Depends(profiles_of)],
        user: Annotated[UserBody, Depends(current_user)],
        request: Request,
    ) -> PublicProfileBody:
        found = profiles.public(
            user.id,
            public_id,
            reads_photo_urls(request),
            reads_court_badges(request),
            reads_golf_badges(request),
        )
        if found is None:
            raise HTTPException(404, NO_PROFILE)
        return found

    return router


def install_profiles(app: FastAPI) -> None:
    """The profiles of the accounts; after install_accounts, which sets the
    database and the errors."""
    app.include_router(profile_routes())
