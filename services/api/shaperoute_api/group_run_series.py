"""The outings of a group that repeat (TASK-610, ADR-0473,
docs/tasks/TASK-610.md): «every Tuesday at 19:00», set once.

A series keeps a rule and the texts of its next dates; each date is a row of
group_runs, as any outing (group_runs.py), with `series_id` and its number
`series_n` beside it. «I'm going», the reminder an hour before, the pages,
the Feed's row and the cancellation of one date are those of the outings.

The rule: date number n is on `first_day + 7 * every_weeks * n` at
`local_time` in `time_zone`, the IANA name of the phone of who created it,
so 19:00 stays 19:00 when the clocks change. A local time that does not
exist (the spring jump) is the same instant as it would be before the jump
(02:30 is 03:30 after it); a time that comes twice is the first of the two.

Who: only the admin and the co-admins of the group create a series (the
user's choice D1, 403 for another member, 404 as for a group that is not
there for who is not in it); its creator changes it; its creator, the
admin and the co-admins stop it. Every week or every 2 weeks (D2), with no
end date until «Stop repeating» (D3). The next HORIZON dates exist (D4):
made at the creation, then by the clock of the group runs, a few series a
round (MAX_SERIES_PER_ROUND), never in the past nor sooner than EARLIEST,
never twice (UNIQUE (series_id, series_n) and ON CONFLICT DO NOTHING). A
series stops making dates when it is stopped, when its first date was hidden
from a report, or when its creator is no longer in the group (and leaving
the group stops it: group_runs.GroupRuns.cancel_outings_of).

Pushes (D5): one group_outing_new to the members when the series is born,
none for the dates made after it; who goes to a date has its reminder.
Changing or stopping «this and the next dates» (D6) tells each one who goes
once, whatever the dates it goes to.

Limits: MAX_SERIES_OF_ACCOUNT series not stopped per account and
MAX_SERIES_OF_GROUP per group; while a series runs, its dates are not
counted in the upcoming outings of group_runs.MAX_UPCOMING; once it is
stopped they are (group_runs.counted_upcoming_sql), and creating a series
checks MAX_UPCOMING too, so stopping a series from a later date makes no
room for more.

Deleting an account deletes its series (ON DELETE CASCADE); deleting a
group, the group's.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, FastAPI, Query, Request, Response
from psycopg import Connection
from psycopg.rows import DictRow
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.db import Database
from shaperoute_api.follows import apart_sql, reads_photo_urls
from shaperoute_api.group_runs import (
    CANCELLED,
    DESTINATION_WRONG,
    EARLIEST,
    EVERYONE_PUBLIC,
    LATEST,
    MAX_TITLE,
    MAX_UPCOMING,
    OUTING_SPORTS,
    OVER_AFTER,
    SPORT_WRONG,
    STARTED,
    TOO_MANY,
    WHEN_WRONG,
    GroupOutingRequestBody,
    GroupRunDetailBody,
    GroupRunRequestBody,
    GroupRuns,
    PusherOf,
    _goers,
    check_visibility,
    check_when,
    checked_destination,
    checked_texts,
    counted_upcoming_sql,
    group_member_sql,
)
from shaperoute_api.push import Kind, Pusher, PushEvent
from shaperoute_api.schemas import ErrorBody

log = logging.getLogger(__name__)

# The next dates of a series that exist at any time (the user's choice D4).
HORIZON = 2
# Series not stopped: per account, per group (texts approved 2026-12-16).
MAX_SERIES_OF_ACCOUNT = 3
MAX_SERIES_OF_GROUP = 5
# The clock: this many series a round, those checked longest ago first.
MAX_SERIES_PER_ROUND = 50
MAX_ZONE = 64

EveryWeeks = Literal[1, 2]

NO_SERIES = "No repeating outing with this id."
NOT_AN_ADMIN = "Only the admin and the co-admins of the group repeat an outing."
GROUP_NEEDED = "A repeating outing belongs to a group."
ZONE_WRONG = "An unknown time zone."
OF_ANOTHER = "This outing is not a date of this repeating outing."
STOPPED = "The outing does not repeat any more."
TOO_MANY_OF_YOURS = f"You can have {MAX_SERIES_OF_ACCOUNT} repeating outings at most."
TOO_MANY_IN_GROUP = f"A group can have {MAX_SERIES_OF_GROUP} repeating outings at most."

# The columns of a date copied from the first one: its route or meeting
# point, sport, visibility, group and organiser never change.
_COPIED = (
    "owner_id, visibility, activity, city, shape, word, style, distance_m,"
    " route_m, similarity, line, walks, on_foot, rotation_deg, start, group_id"
)


# --- Without the database ---


def zone_of(name: str) -> ZoneInfo:
    """The time zone named `name` (IANA); 422 for a name not known."""
    if not name or len(name) > MAX_ZONE or name.startswith(("/", ".")):
        raise AccountError(422, "invalid_request", ZONE_WRONG)
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        raise AccountError(422, "invalid_request", ZONE_WRONG) from None


def period(every_weeks: int) -> timedelta:
    return timedelta(days=7 * every_weeks)


def slot(
    first_day: date, every_weeks: int, local_time: time, zone: ZoneInfo, n: int
) -> datetime:
    """When date number `n` starts, in UTC: its day at `local_time` in
    `zone`. A time the spring jump skips is the same instant as before the
    jump; a time the autumn comes twice is the first of the two (fold 0)."""
    day = first_day + period(every_weeks) * n
    return datetime.combine(day, local_time, tzinfo=zone).astimezone(UTC)


def next_numbers(
    first_day: date,
    every_weeks: int,
    local_time: time,
    zone: ZoneInfo,
    now: datetime,
    horizon: int = HORIZON,
) -> list[int]:
    """The numbers of the next `horizon` dates that start after `now`."""
    today = now.astimezone(zone).date()
    passed = (today - first_day).days // period(every_weeks).days
    n = max(0, passed - 1)
    found: list[int] = []
    while len(found) < horizon:
        if slot(first_day, every_weeks, local_time, zone, n) > now:
            found.append(n)
        n += 1
    return found


def rule_of(
    starts_at: datetime, zone: ZoneInfo, n: int, every_weeks: int
) -> tuple[date, time]:
    """The first day and the local time of a rule whose date number `n`
    starts at `starts_at`."""
    local = starts_at.astimezone(zone)
    return local.date() - period(every_weeks) * n, local.time().replace(tzinfo=None)


# --- The bodies ---


class GroupRunSeriesRequestBody(BaseModel):
    """POST /group-run-series: the first date, as POST /group-runs takes an
    outing of a group, and how it repeats."""

    model_config = ConfigDict(extra="forbid")

    outing: GroupRunRequestBody | GroupOutingRequestBody
    """The first date, of a group; with or without a route."""
    every_weeks: EveryWeeks
    time_zone: str = Field(
        max_length=MAX_ZONE,
        description="The phone's IANA time zone (Europe/Rome): the dates keep"
        " the first one's local time there.",
    )


class GroupRunSeriesChangeBody(BaseModel):
    """PUT /group-run-series/{id}: «This and the next dates», from one of
    them; the texts and when that date starts, which moves the next ones by
    as much (the day of the week and the time)."""

    model_config = ConfigDict(extra="forbid")

    from_group_run_id: UUID
    title: str = Field(description=f"1 to {MAX_TITLE} characters, on one line.")
    starts_at: AwareDatetime = Field(
        description="When that date starts; when changed, from 30 minutes to"
        " 60 days from now."
    )
    meeting_note: str | None = None
    description: str | None = None
    destination: str | None = Field(
        default=None,
        description="An outing without a route only, and needed there.",
    )
    time_zone: str = Field(max_length=MAX_ZONE)


class GroupRunSeriesBody(BaseModel):
    """A repeating outing: GET, PUT /group-run-series/{id}."""

    id: UUID
    group_id: UUID
    every_weeks: int
    weekday: int
    """1 for Monday to 7 for Sunday (ISO), in `time_zone`."""
    local_time: str
    """«19:00», in `time_zone`."""
    time_zone: str
    title: str
    stopped: bool
    may_change: bool
    """Who asks created it, and it is not stopped."""
    may_stop: bool
    """Who asks created it or is the admin or a co-admin, and it is not
    stopped."""


class GroupRunSeriesCreatedBody(BaseModel):
    """POST /group-run-series: the series and its first date."""

    series: GroupRunSeriesBody
    group_run: GroupRunDetailBody


# --- In the database ---


def _stop_sql(viewer: str) -> str:
    """An SQL condition: `viewer` may stop the series `s`."""
    return (
        f"(s.owner_id = {viewer} OR EXISTS (SELECT 1 FROM group_members gm_stop"
        f" WHERE gm_stop.group_id = s.group_id AND gm_stop.user_id = {viewer}"
        " AND gm_stop.role IN ('admin', 'coadmin')))"
    )


@dataclass
class GroupRunSeries:
    """The repeating outings, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    pusher_of: PusherOf
    runs: GroupRuns

    # --- Reading ---

    def _body(self, row: DictRow, viewer_id: int) -> GroupRunSeriesBody:
        zone = ZoneInfo(row["time_zone"])
        first = datetime.combine(row["first_day"], row["local_time"], tzinfo=zone)
        stopped = row["stopped_at"] is not None
        return GroupRunSeriesBody(
            id=row["id"],
            group_id=row["group_id"],
            every_weeks=row["every_weeks"],
            weekday=first.isoweekday(),
            local_time=row["local_time"].strftime("%H:%M"),
            time_zone=row["time_zone"],
            title=row["title"],
            stopped=stopped,
            may_change=not stopped and row["owner_id"] == viewer_id,
            may_stop=not stopped and bool(row["stops"]),
        )

    def _seen(
        self,
        conn: Connection[DictRow],
        viewer_id: int,
        series_id: UUID,
        lock: str = "",
        own: bool = False,
    ) -> DictRow:
        """The series, for a member of its group not kept apart from its
        creator, and with `own` for its creator only; 404 otherwise, as for
        an id that is not there."""
        mine = " AND s.owner_id = %(viewer)s" if own else ""
        row = conn.execute(
            f"SELECT s.*, {_stop_sql('%(viewer)s')} AS stops"
            " FROM group_run_series s WHERE s.id = %(id)s"
            f" AND {group_member_sql('%(viewer)s', 's.group_id')}"
            f" AND NOT {apart_sql('%(viewer)s', 's.owner_id')}{mine}{lock}",
            {"id": series_id, "viewer": viewer_id},
        ).fetchone()
        if row is None:
            raise AccountError(404, "http_error", NO_SERIES)
        return row

    def get(self, viewer_id: int, series_id: UUID) -> GroupRunSeriesBody:
        with self.database.connect() as conn:
            return self._body(self._seen(conn, viewer_id, series_id), viewer_id)

    # --- The next dates ---

    def extend(self, conn: Connection[DictRow], series_id: UUID) -> list[UUID]:
        """The next HORIZON dates of the series made, those not there yet;
        the ids made, never more than HORIZON dates to come in all. Nothing
        for a series stopped, whose first date or group is hidden, or whose
        creator is no longer the admin or a co-admin there; nothing this
        time if another holds the group or its creator. Never a date sooner
        than EARLIEST nor later than LATEST."""
        row = conn.execute(
            "SELECT s.* FROM group_run_series s"
            " JOIN group_runs t ON t.id = s.template_id"
            " JOIN groups gr ON gr.id = s.group_id"
            " JOIN users u ON u.id = s.owner_id"
            " WHERE s.id = %s AND s.stopped_at IS NULL AND t.hidden_at IS NULL"
            " AND gr.hidden_at IS NULL"
            # Its creator still the admin or a co-admin there (D1, and the
            # user's choice of 2026-12-16: a plain member's series stop).
            " AND EXISTS (SELECT 1 FROM group_members gm_owner"
            " WHERE gm_owner.group_id = s.group_id"
            " AND gm_owner.user_id = s.owner_id"
            " AND gm_owner.role IN ('admin', 'coadmin'))"
            # A group or a creator locked by a change of the members or of
            # the account (groups.py takes them FOR UPDATE, then the series)
            # is skipped: the next round makes the dates. The other order
            # would wait on each other.
            " FOR KEY SHARE OF gr, u SKIP LOCKED",
            (series_id,),
        ).fetchone()
        if row is None:
            return []
        now = self.now()
        # Never more than HORIZON dates to come at once, the first included:
        # moving a date sooner (change) does not make room for one more.
        live = conn.execute(
            "SELECT count(*) AS n FROM group_runs WHERE series_id = %s"
            " AND cancelled_at IS NULL AND starts_at > %s",
            (series_id, now),
        ).fetchone()
        assert live is not None
        room = HORIZON - live["n"]
        zone = ZoneInfo(row["time_zone"])
        made: list[UUID] = []
        for n in next_numbers(
            row["first_day"], row["every_weeks"], row["local_time"], zone, now
        ):
            if room <= 0:
                break
            starts_at = slot(
                row["first_day"], row["every_weeks"], row["local_time"], zone, n
            )
            if not now + EARLIEST <= starts_at <= now + LATEST:
                continue
            inserted = conn.execute(
                f"INSERT INTO group_runs ({_COPIED}, title, meeting_note,"
                " description, destination, starts_at, created_at, updated_at,"
                " series_id, series_n)"
                f" SELECT {', '.join('t.' + c.strip() for c in _COPIED.split(','))},"
                " s.title, s.meeting_note, s.description,"
                " CASE WHEN t.line IS NULL THEN s.destination END,"
                " %(starts)s, %(now)s, %(now)s, s.id, %(n)s"
                " FROM group_run_series s JOIN group_runs t ON t.id = s.template_id"
                " WHERE s.id = %(series)s"
                " ON CONFLICT (series_id, series_n) DO NOTHING RETURNING id",
                {"starts": starts_at, "now": now, "series": series_id, "n": n},
            ).fetchone()
            if inserted is not None:
                made.append(inserted["id"])
                room -= 1
        return made

    def extend_all(self, limit: int = MAX_SERIES_PER_ROUND) -> list[UUID]:
        """A round of the clock: the series not stopped checked longest ago,
        `limit` of them, their next dates made. Another process skips the
        series this one holds. Each series in a transaction of its own: one
        that fails is logged and checked all the same, and the others go on.
        The ids made."""
        made: list[UUID] = []
        with self.database.connect() as conn:
            rows = conn.execute(
                "SELECT id FROM group_run_series WHERE stopped_at IS NULL"
                " ORDER BY checked_at NULLS FIRST, id LIMIT %s"
                " FOR UPDATE SKIP LOCKED",
                (limit,),
            ).fetchall()
            for row in rows:
                try:
                    with conn.transaction():
                        made.extend(self.extend(conn, row["id"]))
                except Exception:
                    log.exception("group run series %s: no dates made", row["id"])
            conn.execute(
                "UPDATE group_run_series SET checked_at = %s WHERE id = ANY(%s)",
                (self.now(), [row["id"] for row in rows]),
            )
        return made

    # --- Writing ---

    def create(
        self, user_id: int, body: GroupRunSeriesRequestBody
    ) -> GroupRunSeriesCreatedBody:
        """A series and its first dates, by the admin or a co-admin of the
        group; the members told once (push group_outing_new)."""
        outing = body.outing
        if outing.group_id is None:
            raise AccountError(422, "invalid_request", GROUP_NEEDED)
        zone = zone_of(body.time_zone)
        texts = checked_texts(outing.title, outing.meeting_note, outing.description)
        destination: str | None = None
        if isinstance(outing, GroupOutingRequestBody):
            destination = checked_destination(outing.destination)
            if outing.activity not in OUTING_SPORTS:
                raise AccountError(422, "invalid_request", SPORT_WRONG)
        check_visibility(outing.group_id, outing.visibility)
        now = self.now()
        check_when(outing.starts_at, now)
        first_day, local_time = rule_of(outing.starts_at, zone, 0, body.every_weeks)
        with self.database.connect() as conn:
            # One account's series, and one group's, are created one at a
            # time: the counts below are the counts when the row goes in.
            # The group first, then the account: the order of groups.set_role.
            group = self.runs._group_of_member(conn, user_id, outing.group_id)
            conn.execute(
                "SELECT 1 FROM groups WHERE id = %s FOR NO KEY UPDATE",
                (group["id"],),
            )
            conn.execute("SELECT 1 FROM users WHERE id = %s FOR UPDATE", (user_id,))
            role = conn.execute(
                "SELECT 1 FROM group_members WHERE group_id = %s AND user_id = %s"
                " AND role IN ('admin', 'coadmin')",
                (group["id"], user_id),
            ).fetchone()
            if role is None:
                raise AccountError(403, "http_error", NOT_AN_ADMIN)
            if outing.visibility == "everyone" and group["access"] != "public":
                raise AccountError(422, "invalid_request", EVERYONE_PUBLIC)
            counts = conn.execute(
                "SELECT count(*) FILTER (WHERE owner_id = %(user)s) AS mine,"
                " count(*) FILTER (WHERE group_id = %(group)s) AS group_n"
                " FROM group_run_series WHERE stopped_at IS NULL"
                " AND (owner_id = %(user)s OR group_id = %(group)s)",
                {"user": user_id, "group": group["id"]},
            ).fetchone()
            assert counts is not None
            if counts["mine"] >= MAX_SERIES_OF_ACCOUNT:
                raise AccountError(422, "invalid_request", TOO_MANY_OF_YOURS)
            if counts["group_n"] >= MAX_SERIES_OF_GROUP:
                raise AccountError(422, "invalid_request", TOO_MANY_IN_GROUP)
            # The outings alone count too, and the dates of a series stopped
            # (group_runs.counted_upcoming_sql): stopping a series from a
            # later date does not make room for more.
            upcoming = conn.execute(
                "SELECT count(*) AS n FROM group_runs WHERE owner_id = %s"
                " AND cancelled_at IS NULL AND starts_at > %s"
                f" AND {counted_upcoming_sql()}",
                (user_id, now - OVER_AFTER),
            ).fetchone()
            assert upcoming is not None
            if upcoming["n"] >= MAX_UPCOMING:
                raise AccountError(422, "invalid_request", TOO_MANY)
            if isinstance(outing, GroupOutingRequestBody):
                first_id = self.runs._insert_without_route(
                    conn, user_id, outing, texts, destination, group["city"], now
                )
            else:
                first_id = self.runs._insert_route(conn, user_id, outing, texts, now)
            made = conn.execute(
                "INSERT INTO group_run_series (group_id, owner_id, template_id,"
                " every_weeks, first_day, local_time, time_zone, title,"
                " meeting_note, description, destination, created_at, updated_at,"
                " checked_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,"
                " %s, %s, %s) RETURNING id",
                (
                    group["id"],
                    user_id,
                    first_id,
                    body.every_weeks,
                    first_day,
                    local_time,
                    body.time_zone,
                    texts.title,
                    texts.meeting_note,
                    texts.description,
                    destination,
                    now,
                    now,
                    now,
                ),
            ).fetchone()
            assert made is not None
            series_id: UUID = made["id"]
            conn.execute(
                "UPDATE group_runs SET series_id = %s, series_n = 0 WHERE id = %s",
                (series_id, first_id),
            )
            self.extend(conn, series_id)
            members = self.runs._told_of_outing(conn, user_id, group["id"])
            events = [
                PushEvent(
                    "group_outing_new",
                    user_id,
                    member,
                    text=texts.title,
                    key=str(first_id),
                    group_run_id=first_id,
                    names={"en": group["name"]},
                    number=body.every_weeks,
                )
                for member in members
            ]
            series = self._body(self._seen(conn, user_id, series_id), user_id)
            detail = self.runs._detail(
                conn, user_id, self.runs._seen_row(conn, user_id, first_id)
            )
        self._notify(events)
        return GroupRunSeriesCreatedBody(series=series, group_run=detail)

    def _from_date(
        self, conn: Connection[DictRow], series_id: UUID, group_run_id: UUID
    ) -> DictRow:
        row = conn.execute(
            "SELECT id, series_n, starts_at, meeting_note, cancelled_at"
            " FROM group_runs WHERE id = %s AND series_id = %s FOR UPDATE",
            (group_run_id, series_id),
        ).fetchone()
        if row is None:
            raise AccountError(422, "invalid_request", OF_ANOTHER)
        return row

    def change(
        self, user_id: int, series_id: UUID, body: GroupRunSeriesChangeBody
    ) -> GroupRunSeriesBody:
        """«This and the next dates», by the series' creator: the texts and
        the day and time of the date `from_group_run_id` and of the dates
        after it not started, not cancelled and not changed alone. A date
        that moves tells who goes and has its reminder again; each one who
        goes is told once."""
        zone = zone_of(body.time_zone)
        texts = checked_texts(body.title, body.meeting_note, body.description)
        now = self.now()
        with self.database.connect() as conn:
            series = self._seen(conn, user_id, series_id, " FOR UPDATE OF s", own=True)
            if series["stopped_at"] is not None:
                raise AccountError(422, "invalid_request", STOPPED)
            template = conn.execute(
                "SELECT line IS NULL AS without_route FROM group_runs WHERE id = %s",
                (series["template_id"],),
            ).fetchone()
            assert template is not None
            if template["without_route"]:
                destination = checked_destination(body.destination)
            elif body.destination is not None:
                raise AccountError(422, "invalid_request", DESTINATION_WRONG)
            else:
                destination = None
            start = self._from_date(conn, series_id, body.from_group_run_id)
            if start["cancelled_at"] is not None:
                raise AccountError(422, "invalid_request", CANCELLED)
            if now >= start["starts_at"]:
                raise AccountError(422, "invalid_request", STARTED)
            if body.starts_at != start["starts_at"]:
                check_when(body.starts_at, now)
            every = series["every_weeks"]
            first_day, local_time = rule_of(
                body.starts_at, zone, start["series_n"], every
            )
            conn.execute(
                "UPDATE group_run_series SET first_day = %s, local_time = %s,"
                " time_zone = %s, title = %s, meeting_note = %s, description = %s,"
                " destination = %s, updated_at = %s WHERE id = %s",
                (
                    first_day,
                    local_time,
                    body.time_zone,
                    texts.title,
                    texts.meeting_note,
                    texts.description,
                    destination,
                    now,
                    series_id,
                ),
            )
            dates = conn.execute(
                "SELECT id, series_n, starts_at, meeting_note FROM group_runs"
                " WHERE series_id = %(series)s AND series_n >= %(n)s"
                " AND cancelled_at IS NULL AND starts_at > %(now)s"
                " AND (id = %(from)s OR NOT series_own)"
                " ORDER BY series_n FOR UPDATE",
                {
                    "series": series_id,
                    "n": start["series_n"],
                    "now": now,
                    "from": body.from_group_run_id,
                },
            ).fetchall()
            moved_ids: list[UUID] = []
            later = [
                slot(first_day, every, local_time, zone, one["series_n"])
                for one in dates
            ]
            if any(starts_at > now + LATEST for starts_at in later):
                raise AccountError(422, "invalid_request", WHEN_WRONG)
            for one, starts_at in zip(dates, later, strict=True):
                moved = (
                    starts_at != one["starts_at"]
                    or texts.meeting_note != one["meeting_note"]
                )
                conn.execute(
                    "UPDATE group_runs SET title = %s, starts_at = %s,"
                    " meeting_note = %s, description = %s, destination = %s,"
                    " updated_at = %s, series_own = false,"
                    " reminded_at = CASE WHEN %s THEN NULL ELSE reminded_at END"
                    " WHERE id = %s",
                    (
                        texts.title,
                        starts_at,
                        texts.meeting_note,
                        texts.description,
                        destination,
                        now,
                        moved,
                        one["id"],
                    ),
                )
                if moved:
                    moved_ids.append(one["id"])
            self.extend(conn, series_id)
            events = self._once_each(
                conn, "group_run_changed", user_id, moved_ids, texts.title, None, now
            )
            answer = self._body(self._seen(conn, user_id, series_id), user_id)
        self._notify(events)
        return answer

    def stop(
        self, user_id: int, series_id: UUID, from_group_run_id: UUID | None
    ) -> None:
        """«Stop repeating», or «This and the next dates» cancelled from
        `from_group_run_id`: no date made any more, and the dates not
        started (from that one) cancelled, by the series' creator, the admin
        or a co-admin of the group. Who goes is told once; the creator too
        when another stopped it. Stopped already, nothing changes."""
        now = self.now()
        with self.database.connect() as conn:
            series = conn.execute(
                "SELECT s.id, s.owner_id, s.title, s.stopped_at"
                " FROM group_run_series s WHERE s.id = %(id)s"
                # Its creator, the admin or a co-admin, whatever the blocks:
                # an admin who blocked the creator still stops its series.
                f" AND {_stop_sql('%(viewer)s')}" " FOR UPDATE OF s",
                {"id": series_id, "viewer": user_id},
            ).fetchone()
            if series is None:
                raise AccountError(404, "http_error", NO_SERIES)
            if series["stopped_at"] is not None:
                return
            n_from = 0
            if from_group_run_id is not None:
                n_from = self._from_date(conn, series_id, from_group_run_id)["series_n"]
            conn.execute(
                "UPDATE group_run_series SET stopped_at = %s, updated_at = %s"
                " WHERE id = %s",
                (now, now, series_id),
            )
            cancelled = conn.execute(
                "UPDATE group_runs SET cancelled_at = %s WHERE series_id = %s"
                " AND series_n >= %s AND cancelled_at IS NULL AND starts_at > %s"
                " RETURNING id, starts_at",
                (now, series_id, n_from, now),
            ).fetchall()
            ids = [
                row["id"]
                for row in sorted(
                    cancelled, key=lambda r: (r["starts_at"], str(r["id"]))
                )
            ]
            owner = int(series["owner_id"])
            events = self._once_each(
                conn,
                "group_run_cancelled",
                user_id,
                ids,
                series["title"],
                None if owner == user_id else owner,
                now,
            )
        self._notify(events)

    def _once_each(
        self,
        conn: Connection[DictRow],
        kind: Kind,
        actor_id: int,
        group_run_ids: list[UUID],
        title: str,
        also: int | None,
        now: datetime,
    ) -> list[PushEvent]:
        """One push of `kind` to each one who goes to any of `group_run_ids`
        (and to `also`), opening the first of them; the actor left out."""
        if not group_run_ids:
            return []
        recipients: list[int] = [] if also is None else [also]
        for group_run_id in group_run_ids:
            for one in _goers(conn, group_run_id):
                if one not in recipients:
                    recipients.append(one)
        first = group_run_ids[0]
        return [
            PushEvent(
                kind,
                actor_id,
                recipient,
                text=title,
                key=f"{first}@{now.isoformat()}",
                group_run_id=first,
            )
            for recipient in recipients
            if recipient != actor_id
        ]

    def _notify(self, events: list[PushEvent]) -> None:
        """The pushes, after the write, outside the request; never raises."""
        pusher = self.pusher_of()
        if pusher is None or not events:
            return
        pusher.notify_all(events)


# --- The endpoints ---


def group_run_series_of(
    request: Request, accounts: Annotated[Accounts, Depends(accounts_of)]
) -> GroupRunSeries:
    """In the database of the accounts, on the same clock, with the app's
    pusher."""

    def pusher() -> Pusher | None:
        found: Pusher | None = getattr(request.app.state, "pusher", None)
        return found

    runs = GroupRuns(accounts.database, accounts.now, pusher, reads_photo_urls(request))
    return GroupRunSeries(accounts.database, accounts.now, pusher, runs)


Them = Annotated[GroupRunSeries, Depends(group_run_series_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}


def group_run_series_routes() -> APIRouter:
    router = APIRouter(tags=["group runs"], responses=ACCOUNT_ERRORS)

    @router.post("/group-run-series", status_code=201, responses=NOT_FOUND)
    def create(
        body: GroupRunSeriesRequestBody, series: Them, user: Me
    ) -> GroupRunSeriesCreatedBody:
        return series.create(user.id, body)

    @router.get("/group-run-series/{series_id}", responses=NOT_FOUND)
    def get(series_id: UUID, series: Them, user: Me) -> GroupRunSeriesBody:
        return series.get(user.id, series_id)

    @router.put("/group-run-series/{series_id}", responses=NOT_FOUND)
    def change(
        series_id: UUID, body: GroupRunSeriesChangeBody, series: Them, user: Me
    ) -> GroupRunSeriesBody:
        return series.change(user.id, series_id, body)

    @router.delete(
        "/group-run-series/{series_id}", status_code=204, responses=NOT_FOUND
    )
    def stop(
        series_id: UUID,
        series: Them,
        user: Me,
        from_group_run_id: Annotated[UUID | None, Query()] = None,
    ) -> Response:
        series.stop(user.id, series_id, from_group_run_id)
        return Response(status_code=204)

    return router


def install_group_run_series(app: FastAPI) -> None:
    """The repeating outings; after install_group_runs, whose clock makes
    their next dates each round."""
    accounts: Accounts | None = app.state.accounts
    clock = getattr(app.state, "group_run_clock", None)
    if accounts is not None and clock is not None:

        def pusher() -> Pusher | None:
            found: Pusher | None = getattr(app.state, "pusher", None)
            return found

        runs = GroupRuns(accounts.database, accounts.now, pusher)
        series = GroupRunSeries(accounts.database, accounts.now, pusher, runs)
        clock.rounds.append(series.extend_all)
    app.include_router(group_run_series_routes())
