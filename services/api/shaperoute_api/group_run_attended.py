"""«Who was there» (TASK-612, ADR-0476, docs/tasks/TASK-612.md): an outing
of a group that started keeps the activities of who came.

An activity is linked to an outing only with the «Yes» of who did it
(PUT /group-runs/{id}/attended), outing by outing, and removed whenever its
owner wants (DELETE /group-runs/{id}/attended). The link is the consent:
the activity is never copied and keeps its own visibility in the Feed.

Who (the user's choice D1): any member of the outing's group who sees it,
whether or not it said «I'm going». An activity fits an outing when it is
one's own, started from BEFORE_START before to AFTER_START after the
outing's start, and its track passes within NEAR_MEETING_M of the meeting
point (fits_sql); the sport is not checked. It can be added from the start
until KEPT_FOR after it; one activity each on an outing, one outing for an
activity.

What the others see (D2, D3): the members of the group see the name, the
photo, the sport, the distance and the line of each activity on the
outing's map, never its start time, times, pace or heart rate; its post
only when they see it in the Feed already. Who is outside the group sees
only how many were there (GET /groups/{id}/outings/attended, the cards).
Blocks and accounts hidden from a report are left out as everywhere
(apart_sql), so is the activity of a post hidden from a report.

Removed (D5): by its owner, always; by the admin or a co-admin of the group
(DELETE /group-runs/{id}/attended/{public_id}), which also keeps the card
from asking about that activity again; as its owner leaves the group or is
taken out (group_runs.GroupRuns.cancel_outings_of), and every read keeps
only who is still a member; with the outing, the account, the activity or
the group (ON DELETE CASCADE).

The push (D4): «Were you at {title}?» (group_run_attended_ask), once for
each one and outing, from ASK_FROM to ASK_UNTIL after the start, to who said
«I'm going» and to the organiser, when they have an activity that fits, not
added and not refused with «No». Never to who muted the group; «Push
notifications» and blocks as for every push. Only when the server turns it
on (ASK_VARIABLE), after the app shows the section.
"""

from __future__ import annotations

import json
import logging
import os
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated, Any, get_args
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Request, Response
from psycopg import Connection
from psycopg import errors as pg_errors
from psycopg.rows import DictRow
from pydantic import BaseModel, ConfigDict, Field

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.answer_lines import short_line
from shaperoute_api.db import Database
from shaperoute_api.drawings import shown_sql
from shaperoute_api.follows import (
    PersonBody,
    _person,
    apart_sql,
    person_columns,
    reads_photo_urls,
)
from shaperoute_api.group_runs import (
    CANCELLED,
    NO_GROUP_RUN,
    OVER_AFTER,
    LatLon,
    PusherOf,
    Status,
    group_member_sql,
    seen_sql,
    status_of,
)
from shaperoute_api.push import Language, Pusher, PushEvent
from shaperoute_api.schemas import ErrorBody

log = logging.getLogger(__name__)

# An activity fits an outing when it started within this window of the
# outing's start, and its track passes this close to the meeting point.
BEFORE_START = timedelta(hours=1)
AFTER_START = OVER_AFTER
NEAR_MEETING_M = 1000
# An activity is added until this long after the start; removed always.
KEPT_FOR = timedelta(days=30)
# The push: from the end of the outing, for a day.
ASK_FROM = OVER_AFTER
ASK_UNTIL = OVER_AFTER + timedelta(hours=24)
MAX_ASKED_PER_ROUND = 200
# Who was there, shown at most; and the activities that fit, offered.
MAX_PEOPLE = 100
MAX_FITTING = 10
# The cards that show «5 were there»: «Past outings» and the started ones.
MAX_COUNTED = 40
# The lines on the outing's map: simplified this much, in metres on the
# Web Mercator plane (about 5 m on the ground in Trentino).
LINE_TOLERANCE_M = 8.0

ASK_VARIABLE = "SHAPEROUTE_WHO_WAS_THERE_ASK"
LANGUAGES: tuple[Language, ...] = get_args(Language)

NO_RUN = "No activity of yours with this key."
NOT_STARTED = "The outing has not started yet."
TOO_LATE = "This outing is too long ago to add an activity."
# Texts approved by the user (2026-12-16, tasks/TASK-612.md).
DOESNT_FIT = "This activity doesn't fit the outing's day and place."
USED = "This activity is already on another outing."
NOT_ON_OUTING = "No activity of this member on this outing."
NOT_AN_ADMIN = (
    "Only the admin and the co-admins of the group remove another's activity."
)
GROUP_ONLY = "Only an outing of a group keeps who was there."


def ask_from_env(environ: Mapping[str, str] = os.environ) -> bool:
    """Whether the server sends «Were you at …?»: only with ASK_VARIABLE=1."""
    return environ.get(ASK_VARIABLE, "").strip() == "1"


# --- In the SQL ---


def fits_sql(run: str = "r", outing: str = "g") -> str:
    """An SQL condition: the run `run` (FROM runs) fits the outing `outing`
    (FROM group_runs): started within the outing's window, its track within
    %(near)s metres of the meeting point. Wants %(before)s and %(after)s,
    intervals. The owner of the run is the caller's to check."""
    return (
        f"({run}.started_at >= {outing}.starts_at - %(before)s"
        f" AND {run}.started_at <= {outing}.starts_at + %(after)s"
        f" AND {run}.track IS NOT NULL"
        f" AND ST_DWithin(ST_Force2D({run}.track)::geography, {outing}.start,"
        " %(near)s))"
    )


def _fit_values() -> dict[str, Any]:
    return {"before": BEFORE_START, "after": AFTER_START, "near": NEAR_MEETING_M}


def shown_attended_sql(viewer: str, row: str = "a", outing: str = "g") -> str:
    """An SQL condition: the row `row` of group_run_attended counts for
    `viewer`: its owner is still in the group of `outing`, not kept apart
    from `viewer`, and the post of its activity, if any, is not hidden from a
    report (but to its owner)."""
    return (
        f"({group_member_sql(f'{row}.user_id', f'{outing}.group_id')}"
        f" AND NOT {apart_sql(viewer, f'{row}.user_id')}"
        " AND NOT EXISTS (SELECT 1 FROM drawings hidden_post"
        f" WHERE hidden_post.run_id = {row}.run_id"
        " AND hidden_post.hidden_at IS NOT NULL"
        f" AND hidden_post.user_id <> {viewer}::bigint))"
    )


# --- The bodies ---


class AttendedRequestBody(BaseModel):
    """PUT /group-runs/{id}/attended, POST /group-runs/{id}/attended/no:
    one of the asker's activities, by its key (GET /me/activities)."""

    model_config = ConfigDict(extra="forbid")

    key: str = Field(pattern=r"^[a-z0-9]{8,40}$")


class AttendedPersonBody(BaseModel):
    """One who was there, as the members see it: never a time, a pace or a
    heart rate."""

    person: PersonBody
    activity: str
    distance_m: int
    line: list[LatLon]
    """The activity's track, simplified, for the outing's map."""
    post_id: UUID | None
    """Its post, only when who asks sees it in the Feed already."""
    mine: bool
    may_remove: bool
    """Its owner; the admin and the co-admins of the group for the others."""


class FittingActivityBody(BaseModel):
    """An activity of the asker's own that fits the outing, not added and not
    refused: «Was this the outing?». Only its owner ever sees it."""

    key: str
    activity: str
    distance_m: int
    started_at: datetime


class GroupRunAttendedBody(BaseModel):
    """GET /group-runs/{id}/attended: «Who was there», for the members of
    the outing's group."""

    status: Status
    count: int
    people: list[AttendedPersonBody]
    """Empty before the start and for an outing cancelled."""
    may_add: bool
    """Who asks may add an activity now: started, not cancelled, within
    KEPT_FOR, and none of its activities on the outing yet."""
    fitting: list[FittingActivityBody]
    """Its activities that fit, newest first; empty when it may not add."""


class AttendedCountBody(BaseModel):
    """How many were there at one outing."""

    group_run_id: UUID
    count: int


class GroupAttendedCountsBody(BaseModel):
    """GET /groups/{id}/outings/attended: how many were there at each outing
    of the group that started, as who asks sees them: the number «5 were
    there» on the cards, also for who is outside the group (the user's
    choice D3). Only the outings who asks sees; the latest first."""

    outings: list[AttendedCountBody]


# --- The rules ---


@dataclass
class GroupRunAttended:
    """«Who was there», in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    pusher_of: PusherOf
    photo_urls: bool = True
    ask_on: bool = False

    # --- Reading ---

    def _outing(
        self,
        conn: Connection[DictRow],
        viewer_id: int,
        group_run_id: UUID,
        lock: bool = False,
    ) -> DictRow:
        """The outing, for a member of its group who sees it, with whether
        `viewer_id` is its group's admin or a co-admin; 404 otherwise, as
        for an id that is not there. With `lock`, the group's row is held
        FOR SHARE first: leaving the group holds it FOR UPDATE
        (groups.Groups.leave, the removal of a member), so a link is never
        written for one who has just left."""
        if lock:
            conn.execute(
                "SELECT 1 FROM groups gr JOIN group_runs g ON g.group_id = gr.id"
                " WHERE g.id = %s FOR SHARE OF gr",
                (group_run_id,),
            )
        row = conn.execute(
            "SELECT g.id, g.group_id, g.owner_id, g.title, g.starts_at,"
            " g.cancelled_at, EXISTS (SELECT 1 FROM group_members gm_lead"
            " WHERE gm_lead.group_id = g.group_id"
            " AND gm_lead.user_id = %(viewer)s"
            " AND gm_lead.role IN ('admin', 'coadmin')) AS leads"
            " FROM group_runs g WHERE g.id = %(id)s AND g.group_id IS NOT NULL"
            f" AND g.hidden_at IS NULL AND {seen_sql('%(viewer)s')}"
            f" AND {group_member_sql('%(viewer)s')}",
            {"id": group_run_id, "viewer": viewer_id},
        ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_GROUP_RUN)
        return row

    def _may_add(self, outing: DictRow, now: datetime) -> bool:
        starts_at: datetime = outing["starts_at"]
        return (
            outing["cancelled_at"] is None and starts_at <= now <= starts_at + KEPT_FOR
        )

    def _people(
        self, conn: Connection[DictRow], viewer_id: int, outing: DictRow
    ) -> list[AttendedPersonBody]:
        rows = conn.execute(
            "SELECT a.user_id, r.activity, r.distance_m,"
            f" {person_columns(self.photo_urls)},"
            " ST_AsGeoJSON(ST_Transform(ST_Simplify(ST_Transform("
            "ST_Force2D(r.track), 3857), %(tolerance)s), 4326), 15) AS line,"
            " (SELECT d.id FROM drawings d WHERE d.run_id = r.id"
            f" AND {shown_sql('%(viewer)s')}) AS post_id"
            " FROM group_run_attended a JOIN group_runs g ON g.id = a.group_run_id"
            " JOIN runs r ON r.id = a.run_id JOIN users u ON u.id = a.user_id"
            " LEFT JOIN profile_photos p ON p.user_id = u.id"
            " WHERE a.group_run_id = %(id)s"
            f" AND {shown_attended_sql('%(viewer)s')}"
            " ORDER BY a.created_at, u.public_id LIMIT %(most)s",
            {
                "id": outing["id"],
                "viewer": viewer_id,
                "tolerance": LINE_TOLERANCE_M,
                "most": MAX_PEOPLE,
            },
        ).fetchall()
        leads = bool(outing["leads"])
        return [
            AttendedPersonBody(
                person=_person(row),
                activity=row["activity"],
                distance_m=row["distance_m"],
                line=_line(row["line"]),
                post_id=row["post_id"],
                mine=row["user_id"] == viewer_id,
                may_remove=row["user_id"] == viewer_id or leads,
            )
            for row in rows
        ]

    def _count(self, conn: Connection[DictRow], viewer_id: int, outing: DictRow) -> int:
        row = conn.execute(
            "SELECT count(*) AS n FROM group_run_attended a"
            " JOIN group_runs g ON g.id = a.group_run_id"
            f" WHERE a.group_run_id = %(id)s AND {shown_attended_sql('%(viewer)s')}",
            {"id": outing["id"], "viewer": viewer_id},
        ).fetchone()
        assert row is not None
        return int(row["n"])

    def _fitting(
        self, conn: Connection[DictRow], user_id: int, outing_id: UUID
    ) -> list[FittingActivityBody]:
        """The activities of `user_id` that fit the outing, not on an outing
        and not refused for this one, newest first."""
        rows = conn.execute(
            "SELECT r.key, r.activity, r.distance_m, r.started_at"
            " FROM group_runs g JOIN runs r ON r.user_id = %(me)s"
            f" WHERE g.id = %(id)s AND {fits_sql()}"
            " AND NOT EXISTS (SELECT 1 FROM group_run_attended used"
            " WHERE used.run_id = r.id)"
            " AND NOT EXISTS (SELECT 1 FROM group_run_attended_no refused"
            " WHERE refused.group_run_id = g.id AND refused.user_id = %(me)s"
            " AND refused.run_id = r.id)"
            " ORDER BY r.started_at DESC, r.id DESC LIMIT %(most)s",
            {"id": outing_id, "me": user_id, "most": MAX_FITTING, **_fit_values()},
        ).fetchall()
        return [
            FittingActivityBody(
                key=row["key"],
                activity=row["activity"],
                distance_m=row["distance_m"],
                started_at=row["started_at"],
            )
            for row in rows
        ]

    def _body(
        self, conn: Connection[DictRow], viewer_id: int, outing: DictRow
    ) -> GroupRunAttendedBody:
        now = self.now()
        status = status_of(outing, now)
        shown = status in ("started", "over")
        mine = conn.execute(
            "SELECT 1 FROM group_run_attended WHERE group_run_id = %s"
            " AND user_id = %s",
            (outing["id"], viewer_id),
        ).fetchone()
        # Once one of its activities is on the outing, nothing more is
        # offered: «Remove my activity», then another.
        may_add = mine is None and self._may_add(outing, now)
        return GroupRunAttendedBody(
            status=status,
            count=self._count(conn, viewer_id, outing) if shown else 0,
            people=self._people(conn, viewer_id, outing) if shown else [],
            may_add=may_add,
            fitting=self._fitting(conn, viewer_id, outing["id"]) if may_add else [],
        )

    def get(self, viewer_id: int, group_run_id: UUID) -> GroupRunAttendedBody:
        with self.database.connect() as conn:
            outing = self._outing(conn, viewer_id, group_run_id)
            return self._body(conn, viewer_id, outing)

    def counts(self, viewer_id: int, group_id: UUID) -> GroupAttendedCountsBody:
        """The outings of the group that started, not cancelled, that
        `viewer_id` sees (members; outsiders, the «Everyone» ones of a public
        group), with how many were there; nothing for a group it does not
        see, as for one that is not there."""
        with self.database.connect() as conn:
            rows = conn.execute(
                "SELECT g.id, (SELECT count(*) FROM group_run_attended a"
                " WHERE a.group_run_id = g.id"
                f" AND {shown_attended_sql('%(viewer)s')}) AS n"
                " FROM group_runs g WHERE g.group_id = %(group)s"
                " AND g.cancelled_at IS NULL AND g.starts_at <= %(now)s"
                f" AND {seen_sql('%(viewer)s')}"
                " ORDER BY g.starts_at DESC, g.id DESC LIMIT %(most)s",
                {
                    "group": group_id,
                    "viewer": viewer_id,
                    "now": self.now(),
                    "most": MAX_COUNTED,
                },
            ).fetchall()
        return GroupAttendedCountsBody(
            outings=[
                AttendedCountBody(group_run_id=row["id"], count=int(row["n"]))
                for row in rows
            ]
        )

    # --- Writing ---

    def _own_run(self, conn: Connection[DictRow], user_id: int, key: str) -> int:
        """The id of the asker's activity of `key`; 404 for another's."""
        row = conn.execute(
            "SELECT id FROM runs WHERE user_id = %s AND key = %s", (user_id, key)
        ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_RUN)
        return int(row["id"])

    def add(
        self, user_id: int, group_run_id: UUID, body: AttendedRequestBody
    ) -> GroupRunAttendedBody:
        """«Yes», or «I was there» with one activity: it replaces the one
        `user_id` had on this outing, if any."""
        now = self.now()
        with self.database.connect() as conn:
            outing = self._outing(conn, user_id, group_run_id, lock=True)
            if outing["cancelled_at"] is not None:
                raise AccountError(409, "http_error", CANCELLED)
            if now < outing["starts_at"]:
                raise AccountError(409, "http_error", NOT_STARTED)
            if not self._may_add(outing, now):
                raise AccountError(422, "invalid_request", TOO_LATE)
            run_id = self._own_run(conn, user_id, body.key)
            fits = conn.execute(
                "SELECT 1 FROM group_runs g JOIN runs r ON r.id = %(run)s"
                f" AND r.user_id = %(me)s WHERE g.id = %(id)s AND {fits_sql()}",
                {"id": group_run_id, "run": run_id, "me": user_id, **_fit_values()},
            ).fetchone()
            if fits is None:
                raise AccountError(422, "invalid_request", DOESNT_FIT)
            elsewhere = conn.execute(
                "SELECT 1 FROM group_run_attended WHERE run_id = %s"
                " AND group_run_id <> %s",
                (run_id, group_run_id),
            ).fetchone()
            if elsewhere is not None:
                raise AccountError(409, "http_error", USED)
            try:
                with conn.transaction():
                    conn.execute(
                        "INSERT INTO group_run_attended"
                        " (group_run_id, user_id, run_id, created_at)"
                        " VALUES (%(id)s, %(me)s, %(run)s, %(now)s)"
                        " ON CONFLICT (group_run_id, user_id) DO UPDATE"
                        " SET run_id = EXCLUDED.run_id",
                        {"id": group_run_id, "me": user_id, "run": run_id, "now": now},
                    )
            except pg_errors.UniqueViolation:
                # The same activity added to another outing meanwhile.
                raise AccountError(409, "http_error", USED) from None
            # A «Yes» after a «No» for the same activity: the «No» goes.
            conn.execute(
                "DELETE FROM group_run_attended_no WHERE group_run_id = %s"
                " AND user_id = %s AND run_id = %s",
                (group_run_id, user_id, run_id),
            )
            return self._body(conn, user_id, outing)

    def refuse(
        self, user_id: int, group_run_id: UUID, body: AttendedRequestBody
    ) -> None:
        """«No» to «Was this the outing?»: that activity is not offered again
        for this outing, nor pushed for."""
        with self.database.connect() as conn:
            self._outing(conn, user_id, group_run_id)
            run_id = self._own_run(conn, user_id, body.key)
            conn.execute(
                "INSERT INTO group_run_attended_no"
                " (group_run_id, user_id, run_id, created_at)"
                " VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING",
                (group_run_id, user_id, run_id, self.now()),
            )

    def remove_mine(self, user_id: int, group_run_id: UUID) -> None:
        """«Remove my activity»: whenever, also past KEPT_FOR, and also when
        the outing is no longer seen (a block with its organiser or the
        group's admin, a report): the owner is in the WHERE. 404 only for
        one outside the group, as for an outing that is not there."""
        with self.database.connect() as conn:
            member = conn.execute(
                "SELECT 1 FROM group_runs g WHERE g.id = %(id)s"
                f" AND g.group_id IS NOT NULL AND {group_member_sql('%(viewer)s')}",
                {"id": group_run_id, "viewer": user_id},
            ).fetchone()
            if member is None:
                raise AccountError(404, "http_error", NO_GROUP_RUN)
            conn.execute(
                "DELETE FROM group_run_attended WHERE group_run_id = %s"
                " AND user_id = %s",
                (group_run_id, user_id),
            )

    def remove_other(self, viewer_id: int, group_run_id: UUID, public_id: UUID) -> None:
        """«Remove from the outing», by the admin or a co-admin of the group:
        the role is in the WHERE of the DELETE. The activity is then not
        offered again to its owner for this outing."""
        with self.database.connect() as conn:
            outing = self._outing(conn, viewer_id, group_run_id)
            removed = conn.execute(
                "DELETE FROM group_run_attended a USING users u, group_runs g"
                " WHERE a.group_run_id = %(id)s AND g.id = a.group_run_id"
                " AND u.id = a.user_id AND u.public_id = %(public_id)s"
                # Never one it does not see: a block, a hidden account.
                f" AND NOT {apart_sql('%(viewer)s', 'a.user_id')}"
                " AND EXISTS (SELECT 1 FROM group_members gm_lead"
                " WHERE gm_lead.group_id = g.group_id"
                " AND gm_lead.user_id = %(viewer)s"
                " AND gm_lead.role IN ('admin', 'coadmin'))"
                " RETURNING a.user_id, a.run_id",
                {"id": group_run_id, "public_id": public_id, "viewer": viewer_id},
            ).fetchone()
            if removed is None:
                if not outing["leads"]:
                    raise AccountError(403, "http_error", NOT_AN_ADMIN)
                raise AccountError(404, "http_error", NOT_ON_OUTING)
            conn.execute(
                "INSERT INTO group_run_attended_no"
                " (group_run_id, user_id, run_id, created_at)"
                " VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING",
                (group_run_id, removed["user_id"], removed["run_id"], self.now()),
            )

    # --- The push ---

    def ask_all(self, limit: int = MAX_ASKED_PER_ROUND) -> list[tuple[UUID, int]]:
        """«Were you at …?» to who went to an outing that ended within the
        day and has an activity that fits it, not added and not refused:
        once for each one and outing. The INSERT marks each before the push
        leaves: another process finds it marked, and tells nobody. The
        (outing, account) pairs told; none while the server keeps it off."""
        if not self.ask_on:
            return []
        now = self.now()
        with self.database.connect() as conn:
            rows = conn.execute(
                "WITH went AS ("
                " SELECT g.id AS group_run_id, g.owner_id AS user_id"
                " FROM group_runs g WHERE g.group_id IS NOT NULL"
                " AND g.cancelled_at IS NULL AND g.hidden_at IS NULL"
                " AND g.starts_at > %(until)s AND g.starts_at <= %(from)s"
                " UNION SELECT gg.group_run_id, gg.user_id FROM group_run_going gg"
                " JOIN group_runs g ON g.id = gg.group_run_id"
                " WHERE g.group_id IS NOT NULL AND g.cancelled_at IS NULL"
                " AND g.hidden_at IS NULL"
                " AND g.starts_at > %(until)s AND g.starts_at <= %(from)s)"
                " SELECT w.group_run_id, w.user_id, g.title, gr.name AS group_name"
                " FROM went w JOIN group_runs g ON g.id = w.group_run_id"
                " JOIN groups gr ON gr.id = g.group_id"
                # «Mute» silences it; who left the group is not a member.
                " JOIN group_members m ON m.group_id = g.group_id"
                " AND m.user_id = w.user_id AND NOT m.muted"
                f" WHERE {seen_sql('w.user_id')}"
                " AND NOT EXISTS (SELECT 1 FROM group_run_attended a"
                " WHERE a.group_run_id = w.group_run_id AND a.user_id = w.user_id)"
                " AND NOT EXISTS (SELECT 1 FROM group_run_attended_asked asked"
                " WHERE asked.group_run_id = w.group_run_id"
                " AND asked.user_id = w.user_id)"
                " AND EXISTS (SELECT 1 FROM runs r WHERE r.user_id = w.user_id"
                f" AND {fits_sql()}"
                " AND NOT EXISTS (SELECT 1 FROM group_run_attended used"
                " WHERE used.run_id = r.id)"
                " AND NOT EXISTS (SELECT 1 FROM group_run_attended_no refused"
                " WHERE refused.group_run_id = w.group_run_id"
                " AND refused.user_id = w.user_id AND refused.run_id = r.id))"
                " ORDER BY g.starts_at, w.group_run_id, w.user_id LIMIT %(most)s",
                {
                    "from": now - ASK_FROM,
                    "until": now - ASK_UNTIL,
                    "most": limit,
                    **_fit_values(),
                },
            ).fetchall()
            told: list[DictRow] = []
            for row in rows:
                marked = conn.execute(
                    "INSERT INTO group_run_attended_asked"
                    " (group_run_id, user_id, asked_at) VALUES (%s, %s, %s)"
                    " ON CONFLICT DO NOTHING RETURNING group_run_id",
                    (row["group_run_id"], row["user_id"], now),
                ).fetchone()
                if marked is not None:
                    told.append(row)
        pusher = self.pusher_of()
        if pusher is not None and told:
            try:
                pusher.notify_all(
                    [
                        PushEvent(
                            "group_run_attended_ask",
                            # Of nobody's doing: told as one's own.
                            int(row["user_id"]),
                            int(row["user_id"]),
                            text=row["title"],
                            key=str(row["group_run_id"]),
                            names=dict.fromkeys(LANGUAGES, row["group_name"]),
                            group_run_id=row["group_run_id"],
                        )
                        for row in told
                    ]
                )
            except Exception:
                log.exception("who was there: the pushes were not sent")
        return [(row["group_run_id"], int(row["user_id"])) for row in told]


def _line(geojson: str | None) -> list[LatLon]:
    if geojson is None:
        return []
    coordinates: list[list[float]] = json.loads(geojson)["coordinates"]
    return short_line((lat, lon) for lon, lat in coordinates)


# --- The endpoints ---


def group_run_attended_of(
    request: Request, accounts: Annotated[Accounts, Depends(accounts_of)]
) -> GroupRunAttended:
    """In the database of the accounts, on the same clock, with the app's
    pusher."""

    def pusher() -> Pusher | None:
        found: Pusher | None = getattr(request.app.state, "pusher", None)
        return found

    return GroupRunAttended(
        accounts.database, accounts.now, pusher, reads_photo_urls(request)
    )


Them = Annotated[GroupRunAttended, Depends(group_run_attended_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}


def group_run_attended_routes() -> APIRouter:
    router = APIRouter(tags=["group runs"], responses=ACCOUNT_ERRORS)

    @router.get("/group-runs/{group_run_id}/attended", responses=NOT_FOUND)
    def get(group_run_id: UUID, them: Them, user: Me) -> GroupRunAttendedBody:
        return them.get(user.id, group_run_id)

    @router.get("/groups/{group_id}/outings/attended")
    def counts(group_id: UUID, them: Them, user: Me) -> GroupAttendedCountsBody:
        return them.counts(user.id, group_id)

    @router.put("/group-runs/{group_run_id}/attended", responses=NOT_FOUND)
    def add(
        group_run_id: UUID, body: AttendedRequestBody, them: Them, user: Me
    ) -> GroupRunAttendedBody:
        return them.add(user.id, group_run_id, body)

    @router.post(
        "/group-runs/{group_run_id}/attended/no", status_code=204, responses=NOT_FOUND
    )
    def refuse(
        group_run_id: UUID, body: AttendedRequestBody, them: Them, user: Me
    ) -> Response:
        them.refuse(user.id, group_run_id, body)
        return Response(status_code=204)

    @router.delete(
        "/group-runs/{group_run_id}/attended", status_code=204, responses=NOT_FOUND
    )
    def remove_mine(group_run_id: UUID, them: Them, user: Me) -> Response:
        them.remove_mine(user.id, group_run_id)
        return Response(status_code=204)

    @router.delete(
        "/group-runs/{group_run_id}/attended/{public_id}",
        status_code=204,
        responses=NOT_FOUND,
    )
    def remove_other(
        group_run_id: UUID, public_id: UUID, them: Them, user: Me
    ) -> Response:
        them.remove_other(user.id, group_run_id, public_id)
        return Response(status_code=204)

    return router


def install_group_run_attended(
    app: FastAPI, environ: Mapping[str, str] = os.environ
) -> None:
    """«Who was there»; after install_group_runs, whose clock sends «Were you
    at …?» each round when the server turns it on (ASK_VARIABLE)."""
    accounts: Accounts | None = app.state.accounts
    clock = getattr(app.state, "group_run_clock", None)
    if accounts is not None and clock is not None:

        def pusher() -> Pusher | None:
            found: Pusher | None = getattr(app.state, "pusher", None)
            return found

        attended = GroupRunAttended(
            accounts.database, accounts.now, pusher, ask_on=ask_from_env(environ)
        )
        clock.rounds.append(attended.ask_all)
    app.include_router(group_run_attended_routes())
