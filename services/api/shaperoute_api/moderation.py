"""Blocking and reporting (TASK-121, ADR-0228, docs/API.md, «Block and
report»).

PUT /users/{public_id}/block keeps two members apart, both ways: neither
sees the other's drawings in the feed, comments, reactions, profile or name
in a search (follows.apart_sql, read by each of those modules). Blocking
also ends any follow and any request between the two, in both directions,
and a new request across the block is answered as for nobody. DELETE
unblocks; neither side is told. Both change nothing done again: a second
block keeps one, unblocking someone not blocked is done already.
GET /me/blocked lists the members blocked, the last first, to unblock them.

POST /reports keeps what a member reports, a drawing, a comment, a
member, a group run (TASK-309), a private message (TASK-319: only the
other member of its conversation reports it) or an item tagged on a photo
(TASK-394, outfit_tags.py) or an item of gear (TASK-486, gear.py) or the
video of a live share (TASK-667, live_videos.py: only who may open the
share reports it),
with a reason from a short list: one row for
each reporter and thing, the latest reason kept. No endpoint reads them
(ADR-0228): a new report is emailed to whoever runs
the app, with a link that hides the thing (report_email.py, TASK-291,
ADR-0251); the same member reporting it again with another reason sends
nothing.

Deleting an account deletes its blocks, both ways, and its reports
(ON DELETE CASCADE).
"""

from __future__ import annotations

import logging
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, Literal, get_args
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Query, Request, Response
from psycopg import Connection
from psycopg import errors as pg_errors
from psycopg.rows import DictRow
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
from shaperoute_api.activities import EPOCH, MICROSECOND
from shaperoute_api.db import Database
from shaperoute_api.follows import (
    CURSOR_PATTERN,
    MAX_PAGE_SIZE,
    NO_PROFILE,
    PAGE_SIZE,
    PeoplePageBody,
    _account,
    _person,
    person_columns,
    reads_photo_urls,
)
from shaperoute_api.live_videos import REPORTED_OWNER_SQL as VIDEO_OWNER_SQL
from shaperoute_api.outing_invites import on_block as invites_taken_away
from shaperoute_api.report_email import notify_report
from shaperoute_api.schemas import ErrorBody

ReportKind = Literal[
    "drawing",
    "comment",
    "user",
    "group_run",
    "message",
    "outfit_tag",
    "gear",
    "group",
    "group_message",
    "live_video",
]
"""What is reported: a drawing (a post of the feed), a comment, a member, a
group run (TASK-309), a private message (messages.py), an item tagged on a
photo (outfit_tags.py), an item of gear (gear.py, TASK-486), a group
(groups.py, TASK-495): its admin is who it is reported of; a message of a
group's chat (group_chat.py, TASK-495 part E), only by a member who sees
it; the video of a live share (live_videos.py, TASK-667), by the share's
id, only by who may open the share."""
ReportReason = Literal["spam", "offensive", "harassment", "sexual", "other"]
"""The short list the app shows, in this order. Codes, never the words: the
app says them in its language. The migration's CHECK holds the same list."""
REPORT_KINDS: tuple[ReportKind, ...] = get_args(ReportKind)
REPORT_REASONS: tuple[ReportReason, ...] = get_args(ReportReason)

log = logging.getLogger(__name__)

# After a block is written, in its transaction: the shape game takes one of
# the two out of a team they share (TASK-296 C, game_teams.on_block). A hook
# that fails is rolled back alone, and logged: the block stays.
BlockHook = Callable[[Connection[DictRow], int, int], None]

NOT_YOURSELF_BLOCK = "You cannot block yourself."
NOT_YOURSELF_REPORT = "You cannot report yourself or what you wrote."
NOTHING_TO_REPORT = "Nothing to report with this id."

# The table of each kind, and the column of the account that owns a row. A
# message only for a member of its conversation: the second placeholder. The
# video of a live share only for who may open the share: its own, by name.
OWNER_OF: dict[ReportKind, str] = {
    "drawing": ("SELECT user_id AS owner FROM drawings WHERE id = %s"),
    "comment": "SELECT user_id AS owner FROM comments WHERE id = %s",
    "user": "SELECT id AS owner FROM users WHERE public_id = %s",
    "group_run": "SELECT owner_id AS owner FROM group_runs WHERE id = %s",
    "message": (
        "SELECT m.sender_id AS owner FROM messages m WHERE m.id = %s"
        " AND EXISTS (SELECT 1 FROM conversation_members cm"
        " WHERE cm.conversation_id = m.conversation_id AND cm.user_id = %s)"
    ),
    "outfit_tag": (
        "SELECT d.user_id AS owner FROM drawing_outfit_tags t"
        " JOIN drawings d ON d.id = t.drawing_id WHERE t.id = %s"
    ),
    "gear": "SELECT user_id AS owner FROM gear WHERE id = %s",
    "group": (
        "SELECT user_id AS owner FROM group_members WHERE group_id = %s"
        " AND role = 'admin'"
    ),
    "group_message": (
        "SELECT m.sender_id AS owner FROM group_messages m WHERE m.id = %s"
        " AND EXISTS (SELECT 1 FROM group_members gm"
        " WHERE gm.group_id = m.group_id AND gm.user_id = %s"
        " AND m.created_at >= gm.joined_at)"
    ),
    "live_video": VIDEO_OWNER_SQL,
}


# --- The bodies ---


class ReportRequestBody(BaseModel):
    """POST /reports: packages/shared-types/fixtures/report-request.json."""

    model_config = ConfigDict(extra="forbid")

    kind: ReportKind
    id: UUID
    """The drawing's id, the comment's id, the member's public_id, the
    group run's id, the message's id, the tagged item's id, the gear's id,
    the group's id, the group message's id or, for a video, the live
    share's id."""
    reason: ReportReason


# --- In the database ---


def _cursor(at: datetime, public_id: UUID) -> str:
    return f"{(at - EPOCH) // MICROSECOND}-{public_id.hex}"


def _after_cursor(cursor: str) -> tuple[datetime, UUID]:
    micros, public_id = cursor.split("-")
    return EPOCH + int(micros) * MICROSECOND, UUID(public_id)


@dataclass
class Moderation:
    """Blocks and reports, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]
    on_block: Sequence[BlockHook] = ()
    # The app of the request says follows.READS_PHOTO_URLS: the pictures go
    # as addresses only, and no JPEG is read (ADR-0440).
    photo_urls: bool = False

    def block(self, user_id: int, public_id: str) -> None:
        """`public_id` blocked by `user_id`, and every follow and every tag
        between the two gone; blocked already, it stays so."""
        try:
            with self.database.connect() as conn:
                other = _account(conn, public_id)
                if other == user_id:
                    raise AccountError(422, "invalid_request", NOT_YOURSELF_BLOCK)
                conn.execute(
                    "INSERT INTO blocks (blocker_id, blocked_id, created_at)"
                    " VALUES (%s, %s, %s)"
                    # Blocked again: the row stays as it is, date and all.
                    " ON CONFLICT (blocker_id, blocked_id) DO NOTHING",
                    (user_id, other, self.now()),
                )
                conn.execute(
                    "DELETE FROM follows WHERE (follower_id = %s AND followed_id = %s)"
                    " OR (follower_id = %s AND followed_id = %s)",
                    (user_id, other, other, user_id),
                )
                # And the tags between the two, either way (TASK-567 part
                # A): an unblock does not bring them back.
                conn.execute(
                    "DELETE FROM drawing_tags t USING drawings d"
                    " WHERE d.id = t.drawing_id"
                    " AND ((d.user_id = %s AND t.user_id = %s)"
                    " OR (d.user_id = %s AND t.user_id = %s))",
                    (user_id, other, other, user_id),
                )
                for hook in self.on_block:
                    try:
                        with conn.transaction():
                            hook(conn, user_id, other)
                    except Exception:
                        log.exception("moderation: a hook of the block failed")
        except pg_errors.ForeignKeyViolation:
            # One of the two accounts was deleted while this was written.
            raise AccountError(404, "http_error", NO_PROFILE) from None

    def unblock(self, user_id: int, public_id: str) -> None:
        """`public_id` no longer blocked by `user_id`; a block the other made
        stays."""
        with self.database.connect() as conn:
            other = _account(conn, public_id)
            ended = conn.execute(
                "DELETE FROM blocks WHERE blocker_id = %s AND blocked_id = %s",
                (user_id, other),
            )
            if ended.rowcount:
                # An invitation written while the block was: it must not come
                # back now. Only when there was a block, or this would take
                # away the invitations of two who never blocked each other.
                invites_taken_away(conn, user_id, other)

    def blocked(
        self, user_id: int, limit: int = PAGE_SIZE, cursor: str | None = None
    ) -> PeoplePageBody:
        """A page of the members `user_id` blocked, the last first."""
        where = "b.blocker_id = %s"
        values: list[Any] = [user_id]
        if cursor is not None:
            where += " AND (b.created_at, u.public_id) < (%s, %s)"
            values += _after_cursor(cursor)
        with self.database.connect() as conn:
            rows = conn.execute(
                f"SELECT {person_columns(self.photo_urls)}, b.created_at AS at"
                " FROM blocks b"
                " JOIN users u ON u.id = b.blocked_id"
                " LEFT JOIN profile_photos p ON p.user_id = u.id"
                f" WHERE {where} ORDER BY b.created_at DESC, u.public_id DESC"
                " LIMIT %s",
                (*values, limit + 1),
            ).fetchall()
            count = conn.execute(
                "SELECT count(*) AS n FROM blocks WHERE blocker_id = %s", (user_id,)
            ).fetchone()
        assert count is not None
        page, more = rows[:limit], len(rows) > limit
        return PeoplePageBody(
            people=[_person(row) for row in page],
            next=_cursor(page[-1]["at"], page[-1]["public_id"]) if more else None,
            total=count["n"],
        )

    def report(self, user_id: int, body: ReportRequestBody) -> UUID | None:
        """The report kept, one for each reporter and thing; its id when it
        is new, None when the reporter had reported this thing already. 404
        for nothing with this id, 422 for oneself or one's own. The video of
        a live share is another thing once it has changed: a report of
        before the video now on does not make this one an old one."""
        try:
            with self.database.connect() as conn:
                asked: tuple[Any, ...] | dict[str, Any]
                if body.kind == "live_video":
                    asked = {"share": body.id, "viewer": user_id}
                elif body.kind in ("message", "group_message"):
                    asked = (body.id, user_id)
                else:
                    asked = (body.id,)
                row = conn.execute(OWNER_OF[body.kind], asked).fetchone()
                if row is None:
                    raise AccountError(404, "http_error", NOTHING_TO_REPORT)
                if row["owner"] == user_id:
                    raise AccountError(422, "invalid_request", NOT_YOURSELF_REPORT)
                # The video of a share changes under the same id.
                earlier = None
                if body.kind == "live_video":
                    earlier = conn.execute(
                        "SELECT created_at FROM reports WHERE reporter_id = %s"
                        " AND kind = %s AND target_id = %s",
                        (user_id, body.kind, body.id),
                    ).fetchone()
                kept = conn.execute(
                    "INSERT INTO reports (reporter_id, kind, target_id, reason,"
                    " created_at) VALUES (%s, %s, %s, %s, %s)"
                    " ON CONFLICT (reporter_id, kind, target_id)"
                    " DO UPDATE SET reason = EXCLUDED.reason,"
                    " created_at = EXCLUDED.created_at"
                    # xmax is 0 on a row just inserted, not on one updated.
                    " RETURNING id, (xmax = 0) AS new",
                    (user_id, body.kind, body.id, body.reason, self.now()),
                ).fetchone()
        except pg_errors.ForeignKeyViolation:
            # The account was deleted while it was reporting.
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN) from None
        assert kept is not None
        report_id: UUID = kept["id"]
        of_another = earlier is not None and earlier["created_at"] < row["since"]
        return report_id if kept["new"] or of_another else None


def moderation_of(
    request: Request, accounts: Annotated[Accounts, Depends(accounts_of)]
) -> Moderation:
    """In the database of the accounts, on the same clock, with the hooks
    the other modules put in app.state.on_block."""
    return Moderation(
        accounts.database,
        accounts.now,
        request.app.state.on_block,
        reads_photo_urls(request),
    )


Them = Annotated[Moderation, Depends(moderation_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}


def moderation_routes() -> APIRouter:
    router = APIRouter(tags=["moderation"], responses=ACCOUNT_ERRORS)

    @router.put("/users/{public_id}/block", status_code=204, responses=NOT_FOUND)
    def block(public_id: str, moderation: Them, user: Me) -> Response:
        moderation.block(user.id, public_id)
        return Response(status_code=204)

    @router.delete("/users/{public_id}/block", status_code=204, responses=NOT_FOUND)
    def unblock(public_id: str, moderation: Them, user: Me) -> Response:
        moderation.unblock(user.id, public_id)
        return Response(status_code=204)

    @router.get("/me/blocked")
    def blocked(
        moderation: Them,
        user: Me,
        limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = PAGE_SIZE,
        cursor: Annotated[str | None, Query(pattern=CURSOR_PATTERN)] = None,
    ) -> PeoplePageBody:
        return moderation.blocked(user.id, limit, cursor)

    @router.post("/reports", status_code=204, responses=NOT_FOUND)
    def report(
        body: ReportRequestBody, moderation: Them, user: Me, request: Request
    ) -> Response:
        new = moderation.report(user.id, body)
        if new is not None:
            # After the write, outside the request; never fails it.
            notify_report(request, new)
        return Response(status_code=204)

    return router


def install_moderation(app: FastAPI) -> None:
    """Blocking and reporting; after install_accounts, which sets the
    database and the errors. The modules installed after add to
    app.state.on_block what they do when a block is written."""
    app.state.on_block = []
    app.include_router(moderation_routes())
