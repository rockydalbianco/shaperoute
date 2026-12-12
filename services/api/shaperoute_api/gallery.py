"""«Public gallery» (TASK-596 part A, ADR-0462, docs/API.md, «Gallery»).

The gallery is a public page of the site, getmuw.app/gallery, with the GPS
art of the members who asked for it: the line of a drawing without a map and
without its start and end, what it draws, the sport, the distance and the
username (part B writes it). This part keeps the consents and nothing else:
no page is written here and no endpoint is open without an account.

- users.gallery_since: when the account turned «Public gallery» on,
  confirming that it is 18 or older; null, off. Off for every account from
  the start (the user's choice of 2026-12-08): turning it on without the
  confirmation is refused, every time.
- drawings.gallery_out: the owner took one drawing out («Remove from
  gallery»), whatever the switch says.
- drawings.gallery_review: a word, a photo or a hand drawing enters only
  once the person who runs MuW lets it in (part B asks by email).

Which drawings the gallery shows is GALLERY_SQL, asked again at every
build; the owner is told how one of its own stands by GET
/drawings/{id}/gallery (GALLERY_STATE_SQL), nobody else. The bodies of the
drawings do not change: no app of before and no list is told anything new.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict
from route_engine.shapes import SUPPORTED_SHAPES

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    NOT_SIGNED_IN,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.db import Database, DictConnection
from shaperoute_api.drawings import NO_DRAWING, WITH_RUN_SQL
from shaperoute_api.schemas import ErrorBody

# For FROM drawings d LEFT JOIN runs r (drawings.WITH_RUN_SQL). A candidate:
# every member sees it, it is not hidden, it has a line, it followed a drawn
# route (a shape, a word, a photo or a hand drawing: never a run without
# one, nor a post of photos only), and its owner is not hidden and turned
# «Public gallery» on.
GALLERY_CANDIDATE_SQL = (
    "(d.visibility = 'everyone' AND d.hidden_at IS NULL AND d.track IS NOT NULL"
    " AND r.route IS NOT NULL"
    " AND EXISTS (SELECT 1 FROM users owner WHERE owner.id = d.user_id"
    " AND owner.gallery_since IS NOT NULL AND owner.hidden_at IS NULL))"
)
# A shape of the catalogue (route_engine.shapes). `runs.shape` is what the
# app sent, free text to whoever writes the request by hand: only a name of
# the catalogue enters without being looked at; anything else ("" too) is
# looked at like a word. The names are checked here, then written in the
# SQL as they are.
if not all(re.fullmatch(r"[a-z0-9_]+", name) for name in SUPPORTED_SHAPES):
    raise ValueError("a shape of the catalogue is not [a-z0-9_]+")
CATALOG_SQL = "r.shape IN (" + ", ".join(f"'{n}'" for n in SUPPORTED_SHAPES) + ")"
# A drawing enters 24 hours after its activity ended (the user's choice of
# 2026-12-10): whoever watches the gallery cannot tell who has just finished.
# The end is the first point plus the whole time, pauses included (the M of
# the run's last point), never less than the counted time; an activity
# without a time, or one that ends after `%(now)s`, does not enter.
# The phone's clock is not ours: it must also be 24 hours since the server
# saved the run (`r.created_at`; the user's choice of 2026-12-11), so a run
# sent late waits 24 hours from when it arrived.
# `%(now)s` is the caller's clock: every query with these takes it by name.
# The seconds are capped (MAX_SECONDS, ten years): one absurd run never makes
# every query fail with «interval out of range».
SETTLE_HOURS = 24
MAX_SECONDS = 315_360_000
TIMED_SQL = "coalesce(r.duration_s > 0, false)"
SETTLED_SQL = (
    f"coalesce({TIMED_SQL} AND r.started_at + make_interval(secs => least("
    " greatest(r.duration_s, coalesce(ST_M(ST_EndPoint(r.track)), 0)),"
    f" {MAX_SECONDS})) <= %(now)s - interval '{SETTLE_HOURS} hours'"
    f" AND r.created_at <= %(now)s - interval '{SETTLE_HOURS} hours', false)"
)
# Let in: a shape of the catalogue, unless the person who runs MuW took it
# out after a «Report» (gallery_build --hide), or a word, a photo or a hand
# drawing they let in (the user's choice of 2026-12-08).
LET_IN_SQL = (
    f"(coalesce({CATALOG_SQL}, false)"
    " AND d.gallery_review IS DISTINCT FROM 'kept_out'"
    " OR d.gallery_review = 'shown')"
)
# What the gallery shows: a candidate its owner did not take out, let in,
# and 24 hours after its activity. Asked again at every build, so a drawing
# leaves at the next one.
# The track is opened only for the drawings let in (the CASE is evaluated
# in order), not for every run with a route; the plain conditions stay
# outside it for the planner.
LET_IN_NOW_SQL = f"{GALLERY_CANDIDATE_SQL} AND NOT d.gallery_out AND {LET_IN_SQL}"
GALLERY_SQL = (
    f"({LET_IN_NOW_SQL}"
    f" AND CASE WHEN {LET_IN_NOW_SQL} THEN {SETTLED_SQL} ELSE false END)"
)
# How a drawing stands, as its owner is told: in; soon, let in but not yet
# 24 hours after its activity; out, taken out by the owner; waiting, to be
# looked at; kept_out, looked at and left out; null (NULL), no candidate,
# or let in but without a time (it never enters).
GalleryState = Literal["in", "soon", "out", "waiting", "kept_out"]
GALLERY_STATE_SQL = (
    f"CASE WHEN NOT {GALLERY_CANDIDATE_SQL} THEN NULL"
    " WHEN d.gallery_out THEN 'out'"
    " WHEN d.gallery_review = 'kept_out' THEN 'kept_out'"
    f" WHEN {LET_IN_SQL} THEN CASE WHEN {SETTLED_SQL} THEN 'in'"
    # Without a time it never enters: not «soon» for ever.
    f" WHEN {TIMED_SQL} THEN 'soon' END"
    " ELSE 'waiting' END"
)

ADULT_NEEDED = "To show your drawings in the gallery, confirm that you are 18 or older."


class GalleryBody(BaseModel):
    """GET /me/gallery, and the answer of PUT: «Public gallery»."""

    model_config = ConfigDict(extra="forbid")

    gallery: bool
    """True: the account's drawings for everyone that follow a drawn route
    can appear in the public gallery."""


class GalleryRequestBody(BaseModel):
    """PUT /me/gallery."""

    model_config = ConfigDict(extra="forbid")

    gallery: bool
    adult: bool = False
    """«I'm 18 or older», asked by the app each time the switch is turned
    on: without it, on is refused (422)."""


class DrawingGalleryRequestBody(BaseModel):
    """PUT /drawings/{id}/gallery: «Remove from gallery» or «Show in
    gallery», by the drawing's owner."""

    model_config = ConfigDict(extra="forbid")

    in_gallery: bool


class DrawingGalleryBody(BaseModel):
    """GET /drawings/{id}/gallery, and the answer of PUT: how one's own
    drawing stands in the gallery (null: no candidate)."""

    model_config = ConfigDict(extra="forbid")

    gallery: GalleryState | None


def _utc_now() -> datetime:
    return datetime.now(UTC)


@dataclass
class Gallery:
    """The consents of the gallery, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime] = _utc_now

    def switch(self, user_id: int) -> GalleryBody:
        with self.database.connect() as conn:
            row = conn.execute(
                "SELECT gallery_since FROM users WHERE id = %s", (user_id,)
            ).fetchone()
        if row is None:
            # The account was deleted while it asked.
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN)
        return GalleryBody(gallery=row["gallery_since"] is not None)

    def turn(self, user_id: int, body: GalleryRequestBody) -> GalleryBody:
        """On only with «I'm 18 or older», keeping when it was first turned
        on while it stays on; off forgets it. From the next build of the
        gallery, its drawings come or go."""
        if body.gallery and not body.adult:
            raise AccountError(422, "invalid_request", ADULT_NEEDED)
        with self.database.connect() as conn:
            row = conn.execute(
                "UPDATE users SET gallery_since = CASE WHEN %s"
                " THEN coalesce(gallery_since, %s) END"
                " WHERE id = %s RETURNING gallery_since",
                (body.gallery, self.now(), user_id),
            ).fetchone()
        if row is None:
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN)
        return GalleryBody(gallery=row["gallery_since"] is not None)

    def state(self, user_id: int, drawing_id: str) -> DrawingGalleryBody | None:
        """How one's own drawing stands. None for a drawing that is not the
        account's, as for an id that is not there."""
        wanted = _uuid(drawing_id)
        if wanted is None:
            return None
        with self.database.connect() as conn:
            return _state(conn, user_id, wanted, self.now())

    def keep(
        self, user_id: int, drawing_id: str, in_gallery: bool
    ) -> DrawingGalleryBody | None:
        """The owner takes one drawing out of the gallery, or lets it back.
        None for a drawing that is not the account's, as for an id that is
        not there."""
        wanted = _uuid(drawing_id)
        if wanted is None:
            return None
        with self.database.connect() as conn:
            conn.execute(
                "UPDATE drawings SET gallery_out = %s WHERE id = %s AND user_id = %s",
                (not in_gallery, wanted, user_id),
            )
            return _state(conn, user_id, wanted, self.now())


def _uuid(drawing_id: str) -> UUID | None:
    try:
        return UUID(drawing_id)
    except ValueError:
        return None


def _state(
    conn: DictConnection, user_id: int, wanted: UUID, now: datetime
) -> DrawingGalleryBody | None:
    row = conn.execute(
        f"SELECT {GALLERY_STATE_SQL} AS gallery FROM {WITH_RUN_SQL}"
        " WHERE d.id = %(id)s AND d.user_id = %(user)s",
        {"id": wanted, "user": user_id, "now": now},
    ).fetchone()
    return None if row is None else DrawingGalleryBody(gallery=row["gallery"])


def gallery_of(accounts: Annotated[Accounts, Depends(accounts_of)]) -> Gallery:
    return Gallery(accounts.database, accounts.now)


Kept = Annotated[Gallery, Depends(gallery_of)]
Me = Annotated[UserBody, Depends(current_user)]


def gallery_routes() -> APIRouter:
    router = APIRouter(tags=["gallery"])

    @router.get("/me/gallery", responses=ACCOUNT_ERRORS)
    def gallery_switch(gallery: Kept, user: Me) -> GalleryBody:
        return gallery.switch(user.id)

    @router.put("/me/gallery", responses=ACCOUNT_ERRORS)
    def turn_gallery(body: GalleryRequestBody, gallery: Kept, user: Me) -> GalleryBody:
        return gallery.turn(user.id, body)

    @router.get(
        "/drawings/{drawing_id}/gallery",
        responses={**ACCOUNT_ERRORS, 404: {"model": ErrorBody}},
    )
    def drawing_in_gallery(
        drawing_id: str, gallery: Kept, user: Me
    ) -> DrawingGalleryBody:
        found = gallery.state(user.id, drawing_id)
        if found is None:
            raise HTTPException(404, NO_DRAWING)
        return found

    @router.put(
        "/drawings/{drawing_id}/gallery",
        responses={**ACCOUNT_ERRORS, 404: {"model": ErrorBody}},
    )
    def keep_in_gallery(
        drawing_id: str, body: DrawingGalleryRequestBody, gallery: Kept, user: Me
    ) -> DrawingGalleryBody:
        kept = gallery.keep(user.id, drawing_id, body.in_gallery)
        if kept is None:
            raise HTTPException(404, NO_DRAWING)
        return kept

    return router


def install_gallery(app: FastAPI) -> None:
    """After install_accounts. Without a database the endpoints answer 503,
    as the others of the accounts."""
    app.include_router(gallery_routes())
