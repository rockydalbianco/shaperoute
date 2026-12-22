"""Car rides for a group outing (TASK-626, ADR-0478, docs/tasks/TASK-626.md):
a member of the group who goes to the outing says «I can drive» with its
free seats, or «I need a ride»; the others who go see who drives, how many
seats each has and who needs a ride, and agree in the group chat.

Who (the user's choice D1): only the members of the outing's group who go
to it, the organiser included (it goes always, without a row in
group_run_going). Who sees the outing from outside the group (an
«Everyone» outing of a public group) gets 403; a member who does not go
gets an empty list from GET and 422 from PUT. Who does not see the outing
gets 404, as for an id that is not there.

The seats (D2): who drives says its free seats, 0 to MAX_SEATS, and changes
them by hand; 0 is «Full», only once it already drives: the first «I can
drive» has 1 to MAX_SEATS (422 otherwise). No booking: nobody takes a seat
in the app. No place, no note (D3): they agree in the group chat.

Shown while the outing is upcoming only; cancelled or started, the lists
are empty and nothing is written (D4). Each row shown keeps to who still
goes, is still in the group, still sees the outing and is not kept apart
from who asks (a block either way, an account hidden from a report), as
group_runs.counted_sql does for who goes.

Removed: by its owner, whenever (DELETE /group-runs/{id}/ride); with «Not
going» (group_runs.GroupRuns.not_go, in its transaction); as its owner
leaves the group or is taken out (group_runs.GroupRuns.cancel_outings_of);
with the outing or the account (ON DELETE CASCADE). No push of its own
(D4, D5): the group chat has its own.

Writing a ride holds the group's row FOR SHARE, as leaving it holds it FOR
UPDATE (groups.Groups.leave), and the row of group_run_going FOR SHARE, as
«Not going» deletes it: a ride is never written for one who has just left
the group or stopped going.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, Literal, Self
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Request, Response
from psycopg import Connection
from psycopg import errors as pg_errors
from psycopg.rows import DictRow
from pydantic import BaseModel, ConfigDict, Field, model_validator

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.db import Database
from shaperoute_api.follows import PersonBody, _person, person_columns, reads_photo_urls
from shaperoute_api.group_runs import (
    CANCELLED,
    NO_GROUP_RUN,
    Status,
    counted_sql,
    group_member_sql,
    seen_sql,
    status_of,
)
from shaperoute_api.schemas import ErrorBody

# The free seats of who drives, at most; and the rides shown, at most.
MAX_SEATS = 8
MAX_RIDES = 100

RideKind = Literal["drive", "need"]

# Texts approved by the user (2026-12-21, tasks/TASK-626.md).
SAY_GOING = "Say «I'm going» first."
MEMBERS_ONLY = "Rides are only for the group's members."
CLOSED = "Rides close when the outing starts."
# Never shown by the app, which starts the seats at 1 (D2): for a client
# that sends 0 with its first «I can drive».
FIRST_SEATS = "A first offer of a ride has 1 to 8 free seats."


def goes_sql(who: str, outing: str = "g") -> str:
    """An SQL condition: `who` goes to the outing `outing`: its organiser,
    or a row in group_run_going."""
    return (
        f"({who} = {outing}.owner_id OR EXISTS (SELECT 1 FROM group_run_going"
        f" goes_row WHERE goes_row.group_run_id = {outing}.id"
        f" AND goes_row.user_id = {who}))"
    )


# --- The bodies ---


class RideRequestBody(BaseModel):
    """PUT /group-runs/{id}/ride: «I can drive» with the free seats, or «I
    need a ride» without them."""

    model_config = ConfigDict(extra="forbid")

    kind: RideKind
    seats: int | None = Field(
        default=None,
        ge=0,
        le=MAX_SEATS,
        description=f"For `drive` only: the free seats, 0 («Full») to {MAX_SEATS}.",
    )

    @model_validator(mode="after")
    def _seats_for_who_drives(self) -> Self:
        if self.kind == "drive" and self.seats is None:
            raise ValueError("Who drives says its free seats.")
        if self.kind == "need" and self.seats is not None:
            raise ValueError("Who needs a ride has no seats.")
        return self


class RideBody(BaseModel):
    """One who drives or needs a ride, as who goes sees it: never a place."""

    person: PersonBody
    kind: RideKind
    seats: int | None
    """The free seats of who drives, 0 for «Full»; null for who needs a
    ride."""
    mine: bool


class GroupRunRidesBody(BaseModel):
    """GET /group-runs/{id}/rides: the rides of an outing, for the members of
    its group."""

    status: Status
    may_ride: bool
    """Who asks may say «I can drive» or «I need a ride» now: it goes, and
    the outing is upcoming."""
    drivers: list[RideBody]
    """Who drives, the first to say it first; empty unless `may_ride`."""
    looking: list[RideBody]
    """Who needs a ride, the first to say it first; empty unless
    `may_ride`."""
    mine: RideBody | None
    """The ride of who asks, if any; null unless `may_ride`."""


# --- The rules ---


@dataclass
class GroupRunRides:
    """The rides of the outings, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    photo_urls: bool = True

    def _outing(
        self,
        conn: Connection[DictRow],
        viewer_id: int,
        group_run_id: UUID,
        lock: bool = False,
    ) -> DictRow:
        """The outing `viewer_id` sees, with whether it is in the outing's
        group and goes to it; 404 for one it does not see, 403 for who is
        outside the group. With `lock`, the group's row and the viewer's row
        of group_run_going are held FOR SHARE first."""
        if lock:
            conn.execute(
                "SELECT 1 FROM groups gr JOIN group_runs g ON g.group_id = gr.id"
                " WHERE g.id = %s FOR SHARE OF gr",
                (group_run_id,),
            )
            conn.execute(
                "SELECT 1 FROM group_run_going WHERE group_run_id = %s"
                " AND user_id = %s FOR SHARE",
                (group_run_id, viewer_id),
            )
        row = conn.execute(
            "SELECT g.id, g.group_id, g.owner_id, g.starts_at, g.cancelled_at,"
            " (g.group_id IS NOT NULL"
            f" AND {group_member_sql('%(viewer)s')}) AS member,"
            f" {goes_sql('%(viewer)s')} AS goes"
            f" FROM group_runs g WHERE g.id = %(id)s AND {seen_sql('%(viewer)s')}",
            {"id": group_run_id, "viewer": viewer_id},
        ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_GROUP_RUN)
        if not row["member"]:
            raise AccountError(403, "http_error", MEMBERS_ONLY)
        return row

    def _rides(
        self, conn: Connection[DictRow], viewer_id: int, outing_id: UUID
    ) -> list[RideBody]:
        """The rides of the outing that count for `viewer_id`: who still goes
        and is in the group, as counted_sql keeps who goes. Aliased `gg`,
        the alias counted_sql reads. In the order they were said; two said
        at the same instant by the older account first, never at random."""
        rows = conn.execute(
            "SELECT gg.user_id, gg.kind, gg.seats,"
            f" {person_columns(self.photo_urls)}"
            " FROM group_run_rides gg JOIN group_runs g ON g.id = gg.group_run_id"
            " JOIN users u ON u.id = gg.user_id"
            " LEFT JOIN profile_photos p ON p.user_id = u.id"
            " WHERE gg.group_run_id = %(id)s"
            f" AND {goes_sql('gg.user_id')}"
            f" AND {group_member_sql('gg.user_id')}"
            f" AND {counted_sql('%(viewer)s')}"
            " ORDER BY gg.created_at, gg.user_id LIMIT %(most)s",
            {"id": outing_id, "viewer": viewer_id, "most": MAX_RIDES},
        ).fetchall()
        return [_ride(row, viewer_id) for row in rows]

    def _mine(
        self, conn: Connection[DictRow], viewer_id: int, outing_id: UUID
    ) -> RideBody | None:
        """The ride of `viewer_id` itself, read on its own: the lists stop at
        MAX_RIDES, and a late rider still sees its own."""
        row = conn.execute(
            "SELECT gg.user_id, gg.kind, gg.seats,"
            f" {person_columns(self.photo_urls)}"
            " FROM group_run_rides gg JOIN users u ON u.id = gg.user_id"
            " LEFT JOIN profile_photos p ON p.user_id = u.id"
            " WHERE gg.group_run_id = %s AND gg.user_id = %s",
            (outing_id, viewer_id),
        ).fetchone()
        return None if row is None else _ride(row, viewer_id)

    def _body(
        self, conn: Connection[DictRow], viewer_id: int, outing: DictRow
    ) -> GroupRunRidesBody:
        status = status_of(outing, self.now())
        may_ride = bool(outing["goes"]) and status == "upcoming"
        rides = self._rides(conn, viewer_id, outing["id"]) if may_ride else []
        return GroupRunRidesBody(
            status=status,
            may_ride=may_ride,
            drivers=[one for one in rides if one.kind == "drive"],
            looking=[one for one in rides if one.kind == "need"],
            mine=self._mine(conn, viewer_id, outing["id"]) if may_ride else None,
        )

    def get(self, viewer_id: int, group_run_id: UUID) -> GroupRunRidesBody:
        with self.database.connect() as conn:
            outing = self._outing(conn, viewer_id, group_run_id)
            return self._body(conn, viewer_id, outing)

    def put(
        self, user_id: int, group_run_id: UUID, body: RideRequestBody
    ) -> GroupRunRidesBody:
        """«I can drive» or «I need a ride», or the seats changed: it
        replaces the ride `user_id` had on this outing, if any."""
        now = self.now()
        with self.database.connect() as conn:
            outing = self._outing(conn, user_id, group_run_id, lock=True)
            status = status_of(outing, now)
            if status == "cancelled":
                raise AccountError(409, "http_error", CANCELLED)
            if status != "upcoming":
                raise AccountError(422, "invalid_request", CLOSED)
            if not outing["goes"]:
                raise AccountError(422, "invalid_request", SAY_GOING)
            if body.kind == "drive" and body.seats == 0:
                drives = conn.execute(
                    "SELECT 1 FROM group_run_rides WHERE group_run_id = %s"
                    " AND user_id = %s AND kind = 'drive'",
                    (group_run_id, user_id),
                ).fetchone()
                if drives is None:
                    raise AccountError(422, "invalid_request", FIRST_SEATS)
            self._write(conn, user_id, group_run_id, body, now)
            return self._body(conn, user_id, outing)

    def _write(
        self,
        conn: Connection[DictRow],
        user_id: int,
        group_run_id: UUID,
        body: RideRequestBody,
        now: datetime,
    ) -> None:
        """The ride written, or replaced. The outing or the account deleted
        between the check and the INSERT: 404, as GroupRuns.go answers."""
        try:
            conn.execute(
                "INSERT INTO group_run_rides"
                " (group_run_id, user_id, kind, seats, created_at, updated_at)"
                " VALUES (%(id)s, %(me)s, %(kind)s, %(seats)s, %(now)s, %(now)s)"
                " ON CONFLICT (group_run_id, user_id) DO UPDATE"
                " SET kind = EXCLUDED.kind, seats = EXCLUDED.seats,"
                " updated_at = EXCLUDED.updated_at,"
                # Who turns from needing a ride to driving, or back, goes to
                # the end of the other list, as one who says it now.
                " created_at = CASE WHEN group_run_rides.kind = EXCLUDED.kind"
                " THEN group_run_rides.created_at ELSE EXCLUDED.created_at END",
                {
                    "id": group_run_id,
                    "me": user_id,
                    "kind": body.kind,
                    "seats": body.seats,
                    "now": now,
                },
            )
        except pg_errors.ForeignKeyViolation:
            # The outing, or the account, was deleted meanwhile.
            raise AccountError(404, "http_error", NO_GROUP_RUN) from None

    def remove(self, user_id: int, group_run_id: UUID) -> None:
        """«Remove»: whenever, also once the outing started or is no longer
        seen; the owner is in the WHERE. Twice is once. 404 only for one
        outside the group, as for an outing that is not there."""
        with self.database.connect() as conn:
            member = conn.execute(
                "SELECT 1 FROM group_runs g WHERE g.id = %(id)s"
                f" AND g.group_id IS NOT NULL AND {group_member_sql('%(viewer)s')}",
                {"id": group_run_id, "viewer": user_id},
            ).fetchone()
            if member is None:
                raise AccountError(404, "http_error", NO_GROUP_RUN)
            conn.execute(
                "DELETE FROM group_run_rides WHERE group_run_id = %s AND user_id = %s",
                (group_run_id, user_id),
            )


def _ride(row: DictRow, viewer_id: int) -> RideBody:
    return RideBody(
        person=_person(row),
        kind=row["kind"],
        seats=row["seats"],
        mine=row["user_id"] == viewer_id,
    )


# --- The endpoints ---


def group_run_rides_of(
    request: Request, accounts: Annotated[Accounts, Depends(accounts_of)]
) -> GroupRunRides:
    """In the database of the accounts, on the same clock."""
    return GroupRunRides(accounts.database, accounts.now, reads_photo_urls(request))


Them = Annotated[GroupRunRides, Depends(group_run_rides_of)]
Me = Annotated[UserBody, Depends(current_user)]
ERRORS: dict[int | str, dict[str, Any]] = {
    403: {"model": ErrorBody},
    404: {"model": ErrorBody},
}


def group_run_rides_routes() -> APIRouter:
    router = APIRouter(tags=["group runs"], responses=ACCOUNT_ERRORS)

    @router.get("/group-runs/{group_run_id}/rides", responses=ERRORS)
    def get(group_run_id: UUID, them: Them, user: Me) -> GroupRunRidesBody:
        return them.get(user.id, group_run_id)

    @router.put("/group-runs/{group_run_id}/ride", responses=ERRORS)
    def put(
        group_run_id: UUID, body: RideRequestBody, them: Them, user: Me
    ) -> GroupRunRidesBody:
        return them.put(user.id, group_run_id, body)

    @router.delete("/group-runs/{group_run_id}/ride", status_code=204, responses=ERRORS)
    def remove(group_run_id: UUID, them: Them, user: Me) -> Response:
        them.remove(user.id, group_run_id)
        return Response(status_code=204)

    return router


def install_group_run_rides(app: FastAPI) -> None:
    """The rides of the outings (TASK-626); they need a token."""
    app.include_router(group_run_rides_routes())
