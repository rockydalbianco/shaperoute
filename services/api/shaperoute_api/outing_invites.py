"""«Invite» (TASK-592 part E4, ADR-0456, docs/API.md «Invite to an outing»):
a member proposes to another to go out together.

POST /users/{public_id}/outing-invites creates, in one transaction, an
outing for the followers without a route and without a group (group_runs.py),
the invitation (group_run_invites, 0134) and the message that carries it in
the conversation of the two (messages.py, attachment `outing`): none of the
three is ever there without the others.

Only in a conversation `open` to who invites (the user's choice 26), so a
request never carries a meeting point: 409 otherwise, and nothing is made.
Who sees the outing (group_runs.seen_sql): its organiser's followers, and
who was invited, follower or not (choices 23 and 25), also once the
conversation is no longer open. A block hides it as every group run and
deletes the invitation, as it ends the follows: unblocking brings nothing
back.

The same invitation sent again (a second tap, an answer lost on the way) is
the one there: no second outing, no second message, no second push. Against
spam an account has MAX_UPCOMING outings, as for every group run, and sends
MAX_INVITES_A_DAY invitations in a day, MAX_INVITES_TO_ONE of them to the
same member: cancelling an outing does not give one back.

The push names who invites and nothing else: never the place, the day or
the title, which a locked phone would show.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, Request
from psycopg import Connection
from psycopg import errors as pg_errors
from psycopg.rows import DictRow
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    NOT_SIGNED_IN,
    AccountError,
    Accounts,
    UserBody,
    current_user,
)
from shaperoute_api.group_runs import (
    MAX_DESCRIPTION,
    MAX_DESTINATION,
    MAX_MEETING_NOTE,
    MAX_TITLE,
    MAX_UPCOMING,
    OUTING_SPORTS,
    OVER_AFTER,
    SPORT_WRONG,
    TOO_MANY,
    GroupRunDetailBody,
    GroupRuns,
    Texts,
    check_when,
    checked_destination,
    checked_texts,
    counted_upcoming_sql,
    group_runs_of,
)
from shaperoute_api.messages import (
    ATTACHMENT_IN_REQUEST,
    WAITING,
    _other,
    _state,
    opened,
    wrote,
)
from shaperoute_api.push import PushEvent, notify
from shaperoute_api.schemas import ErrorBody

A_DAY = timedelta(days=1)
# Invitations sent in a day by one account, and to one member.
MAX_INVITES_A_DAY = 20
MAX_INVITES_TO_ONE = 5
TOO_MANY_INVITES = "Too many invitations in a day: try again later."
# Two meeting points nearer than this are the same one.
SAME_POINT_M = 1.0


class OutingInviteRequestBody(BaseModel):
    """POST /users/{public_id}/outing-invites:
    packages/shared-types/fixtures/outing-invite-request.json. For the
    followers and who is invited: there is no `visibility` to choose."""

    model_config = ConfigDict(extra="forbid")

    activity: str = Field(description="One of the sports recorded outdoors.")
    meeting_point: tuple[
        Annotated[float, Field(ge=-90, le=90)], Annotated[float, Field(ge=-180, le=180)]
    ] = Field(description="(lat, lon), the meeting point picked on the map.")
    title: str = Field(description=f"1 to {MAX_TITLE} characters, on one line.")
    starts_at: AwareDatetime = Field(
        description="From 30 minutes to 60 days from now, with its offset."
    )
    destination: str | None = Field(
        default=None, description=f"One line of {MAX_DESTINATION} at most."
    )
    meeting_note: str | None = Field(
        default=None,
        description=f"«Where exactly», one line of {MAX_MEETING_NOTE} at most.",
    )
    description: str | None = Field(
        default=None, description=f"{MAX_DESCRIPTION} characters at most."
    )


@dataclass(frozen=True)
class Invited:
    """The outing made, or the one there already: then no message."""

    outing: GroupRunDetailBody
    recipient_id: int
    message_id: UUID | None


@dataclass
class OutingInvites:
    """The invitations, in the database of the accounts."""

    runs: GroupRuns

    def invite(
        self, user_id: int, public_id: str, body: OutingInviteRequestBody
    ) -> Invited:
        """`public_id` invited to a new outing: 404 for nobody, or one kept
        apart; 409 outside an `open` conversation; 422 for what an outing
        refuses; 429 past the most in a day."""
        texts = checked_texts(body.title, body.meeting_note, body.description)
        destination = checked_destination(body.destination, needed=False)
        if body.activity not in OUTING_SPORTS:
            raise AccountError(422, "invalid_request", SPORT_WRONG)
        now = self.runs.now()
        check_when(body.starts_at, now)
        try:
            with self.runs.database.connect() as conn:
                # One account's invitations are made one at a time: the counts
                # below hold when the rows go in. NO KEY: a message the same
                # account sends meanwhile only refers to its row, and must not
                # wait here while this waits for the conversation.
                conn.execute(
                    "SELECT 1 FROM users WHERE id = %s FOR NO KEY UPDATE", (user_id,)
                ).fetchone()
                other = _other(conn, user_id, public_id)
                conversation_id = opened(conn, user_id, other, now)
                state = _state(conn, user_id, other)
                if state != "open":
                    raise AccountError(
                        409,
                        "http_error",
                        WAITING if state == "waiting" else ATTACHMENT_IN_REQUEST,
                    )
                made_id = self._same(conn, user_id, other, body, texts, destination)
                message_id: UUID | None = None
                if made_id is None:
                    self._check_counts(conn, user_id, other, now)
                    made_id = self._insert(conn, user_id, body, texts, destination, now)
                    conn.execute(
                        "INSERT INTO group_run_invites (group_run_id, user_id,"
                        " created_at) VALUES (%s, %s, %s)",
                        (made_id, other, now),
                    )
                    message_id = self._message(
                        conn, conversation_id, user_id, made_id, now
                    )
                    wrote(conn, conversation_id, user_id, other, state, now)
                outing = self.runs.detail_in(conn, user_id, made_id)
        except pg_errors.ForeignKeyViolation:
            # An account was deleted while it was writing.
            raise AccountError(401, "not_signed_in", NOT_SIGNED_IN) from None
        return Invited(outing, other, message_id)

    @staticmethod
    def _same(
        conn: Connection[DictRow],
        user_id: int,
        other: int,
        body: OutingInviteRequestBody,
        texts: Texts,
        destination: str | None,
    ) -> UUID | None:
        """The same invitation of `user_id` to `other`, not cancelled."""
        lat, lon = body.meeting_point
        row = conn.execute(
            "SELECT g.id FROM group_runs g JOIN group_run_invites i"
            " ON i.group_run_id = g.id AND i.user_id = %(other)s"
            " WHERE g.owner_id = %(user)s AND g.cancelled_at IS NULL"
            " AND g.starts_at = %(starts_at)s AND g.activity = %(activity)s"
            " AND g.title = %(title)s"
            " AND g.meeting_note IS NOT DISTINCT FROM %(note)s::text"
            " AND g.description IS NOT DISTINCT FROM %(description)s::text"
            " AND g.destination IS NOT DISTINCT FROM %(destination)s::text"
            " AND ST_DWithin(g.start, ST_SetSRID(ST_MakePoint(%(lon)s, %(lat)s),"
            " 4326)::geography, %(same_m)s)"
            " ORDER BY g.created_at LIMIT 1",
            {
                "user": user_id,
                "other": other,
                "starts_at": body.starts_at,
                "activity": body.activity,
                "title": texts.title,
                "note": texts.meeting_note,
                "description": texts.description,
                "destination": destination,
                "lat": lat,
                "lon": lon,
                "same_m": SAME_POINT_M,
            },
        ).fetchone()
        return None if row is None else row["id"]

    @staticmethod
    def _check_counts(
        conn: Connection[DictRow], user_id: int, other: int, now: datetime
    ) -> None:
        """422 past MAX_UPCOMING outings, as for any; 429 past the most
        invitations in a day, cancelled outings included, with when the
        oldest that counts is a day old."""
        upcoming = conn.execute(
            "SELECT count(*) AS n FROM group_runs WHERE owner_id = %s"
            " AND cancelled_at IS NULL AND starts_at > %s"
            f" AND {counted_upcoming_sql()}",
            (user_id, now - OVER_AFTER),
        ).fetchone()
        assert upcoming is not None
        if upcoming["n"] >= MAX_UPCOMING:
            raise AccountError(422, "invalid_request", TOO_MANY)
        sent = conn.execute(
            "SELECT i.created_at, i.user_id FROM group_run_invites i"
            " JOIN group_runs g ON g.id = i.group_run_id"
            " WHERE g.owner_id = %s AND i.created_at > %s"
            " ORDER BY i.created_at DESC",
            (user_id, now - A_DAY),
        ).fetchall()
        to_one = [row["created_at"] for row in sent if row["user_id"] == other]
        waits = [
            times[most - 1] + A_DAY - now
            for times, most in (
                ([row["created_at"] for row in sent], MAX_INVITES_A_DAY),
                (to_one, MAX_INVITES_TO_ONE),
            )
            if len(times) >= most
        ]
        if waits:
            raise AccountError(
                429,
                "too_many_requests",
                TOO_MANY_INVITES,
                math.ceil(max(waits).total_seconds()),
            )

    @staticmethod
    def _insert(
        conn: Connection[DictRow],
        user_id: int,
        body: OutingInviteRequestBody,
        texts: Texts,
        destination: str | None,
        now: datetime,
    ) -> UUID:
        """The outing: no line, nothing measured, no group, so no city."""
        lat, lon = body.meeting_point
        made = conn.execute(
            "INSERT INTO group_runs (owner_id, title, starts_at, meeting_note,"
            " description, visibility, activity, city, destination, start,"
            " created_at, updated_at) VALUES (%s, %s, %s, %s, %s, 'followers', %s,"
            " '', %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography, %s, %s)"
            " RETURNING id",
            (
                user_id,
                texts.title,
                body.starts_at,
                texts.meeting_note,
                texts.description,
                body.activity,
                destination,
                lon,
                lat,
                now,
                now,
            ),
        ).fetchone()
        assert made is not None
        made_id: UUID = made["id"]
        return made_id

    @staticmethod
    def _message(
        conn: Connection[DictRow],
        conversation_id: UUID,
        user_id: int,
        outing_id: UUID,
        now: datetime,
    ) -> UUID:
        kept = conn.execute(
            "INSERT INTO messages (conversation_id, sender_id, text, created_at,"
            " attachment, group_run_id) VALUES (%s, %s, '', %s, 'outing', %s)"
            " RETURNING id",
            (conversation_id, user_id, now, outing_id),
        ).fetchone()
        assert kept is not None
        message_id: UUID = kept["id"]
        return message_id


def on_block(conn: Connection[DictRow], blocker: int, blocked: int) -> None:
    """A block takes the invitations between the two away, in its own
    transaction, as it deletes their conversation (messages.on_block). An
    unblock does it again (moderation.py), for one written meanwhile."""
    conn.execute(
        "DELETE FROM group_run_invites i USING group_runs g"
        " WHERE g.id = i.group_run_id"
        " AND ((g.owner_id = %(a)s AND i.user_id = %(b)s)"
        " OR (g.owner_id = %(b)s AND i.user_id = %(a)s))",
        {"a": blocker, "b": blocked},
    )


def outing_invites_of(
    runs: Annotated[GroupRuns, Depends(group_runs_of)],
) -> OutingInvites:
    return OutingInvites(runs)


def outing_invite_routes() -> APIRouter:
    router = APIRouter(tags=["group runs"], responses=ACCOUNT_ERRORS)

    @router.post(
        "/users/{public_id}/outing-invites",
        status_code=201,
        responses={404: {"model": ErrorBody}, 409: {"model": ErrorBody}},
    )
    def invite(
        public_id: str,
        body: OutingInviteRequestBody,
        invites: Annotated[OutingInvites, Depends(outing_invites_of)],
        user: Annotated[UserBody, Depends(current_user)],
        request: Request,
    ) -> GroupRunDetailBody:
        made = invites.invite(user.id, public_id, body)
        if made.message_id is not None:
            notify(
                request,
                PushEvent(
                    "message",
                    user.id,
                    made.recipient_id,
                    key=str(made.message_id),
                    attachment="outing",
                ),
            )
        return made.outing

    return router


def install_outing_invites(app: FastAPI) -> None:
    """The invitations; called by install_group_runs, after
    install_moderation, whose blocks take them away."""
    accounts: Accounts | None = app.state.accounts
    hooks: list[Any] | None = getattr(app.state, "on_block", None)
    if accounts is not None and hooks is not None:
        hooks.append(on_block)
    app.include_router(outing_invite_routes())
