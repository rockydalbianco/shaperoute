"""«Photos of my activities» (TASK-525 part A, ADR-0422, docs/API.md, «Track
photos»).

A member who sees a drawing with a line can make a photo of their own with
that line on top, its owner's username, the distance and the time, and share
it outside the app (the app's part B and C). The photo is made on the phone:
nothing of it reaches the server. What the server keeps is the owner's
consent, users.track_photos, on from the start (the user's choice of
2026-11-29): off, the app offers the photo to no one else on the account's
drawings. Its owner is always offered it on its own.

The lists of drawings tell the app with `track_photo`
(drawings.TRACK_PHOTO_SQL), asked again at every request, so the photo stops
being offered the moment the owner turns the switch off. Which drawings a
member sees at all («Everyone», «Followers») stays the lists' own rule.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI
from pydantic import BaseModel, ConfigDict

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    NOT_SIGNED_IN,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.db import Database


class TrackPhotosBody(BaseModel):
    """GET and PUT /me/track-photos: «Photos of my activities»."""

    model_config = ConfigDict(extra="forbid")

    track_photos: bool
    """True: other members who see a drawing of the account with a line are
    offered a photo with it."""


@dataclass
class TrackPhotos:
    """The switch of the photos with the line, in the database of the
    accounts."""

    database: Database

    def switch(self, user_id: int) -> TrackPhotosBody:
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT track_photos FROM users WHERE id = %s", (user_id,)
            ).fetchone()
        if row is None:
            # The account was deleted while it asked.
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN)
        return TrackPhotosBody(track_photos=row["track_photos"])

    def turn(self, user_id: int, on: bool) -> TrackPhotosBody:
        """The switch as its owner leaves it: from the next request the
        drawings of the account say so with `track_photo`."""
        with self.database.connect() as conn:
            row = conn.execute(
                "UPDATE users SET track_photos = %s WHERE id = %s"
                " RETURNING track_photos",
                (on, user_id),
            ).fetchone()
        if row is None:
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN)
        return TrackPhotosBody(track_photos=row["track_photos"])


def track_photos_of(accounts: Annotated[Accounts, Depends(accounts_of)]) -> TrackPhotos:
    return TrackPhotos(accounts.database)


Photos = Annotated[TrackPhotos, Depends(track_photos_of)]
Me = Annotated[UserBody, Depends(current_user)]


def track_photo_routes() -> APIRouter:
    router = APIRouter(tags=["track photos"])

    @router.get("/me/track-photos", responses=ACCOUNT_ERRORS)
    def track_photos_switch(photos: Photos, user: Me) -> TrackPhotosBody:
        return photos.switch(user.id)

    @router.put("/me/track-photos", responses=ACCOUNT_ERRORS)
    def turn_track_photos(
        body: TrackPhotosBody, photos: Photos, user: Me
    ) -> TrackPhotosBody:
        return photos.turn(user.id, body.track_photos)

    return router


def install_track_photos(app: FastAPI) -> None:
    """After install_accounts. Without a database the endpoints answer 503,
    as the others of the accounts."""
    app.include_router(track_photo_routes())
