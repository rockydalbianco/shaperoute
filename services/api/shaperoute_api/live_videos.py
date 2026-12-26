"""The video of a live share (TASK-667 part B1, ADR-0486, docs/API.md, «The
video of a live share»): a live on YouTube or Twitch that the owner of a
share adds to it. The video stays on its platform: MuW never receives,
sends on or keeps video, only where it is.

PUT /me/live-shares/{id}/video takes the link the owner pasted and keeps
what live_video_link.py reads in it, the platform and the id: never the
link, so nobody is ever sent to an address of somebody's choice. Only
YouTube and Twitch; anything else is 422. A second PUT changes the video.
It needs the account to have said «I am 18 or older» (the user's choice 10):
the same word as the Live map's, kept in the same place
(live_map_prefs.adult_confirmed_at), so it is said once for both. Saying it
here never changes who sees the account on the map.

GET /me/live-shares/{id}/video is what the owner's sheet reads: the video
on now, and whether the account has said it is 18 or older.
DELETE /me/live-shares/{id}/video takes the video off.

Who gets the video back is who may open the share in the app (the user's
choice 2): GET /live-shares/{id} carries it (live_shares.py, video_seen).
The page of the link (GET /live) does not yet: that is part D. The Live map
never does: it has no place for it.

A video is reported as `live_video`, by the share's id, only by who may
open the share (moderation.py); the link «Hide» of the report email hides
it from everyone but its owner (report_email.py). What was hidden stays
hidden when the owner changes the video, and when it takes it off and adds
one again: only «Undo» shows it. Taking a video off empties its row and
leaves it there, so that a «Hide» pressed after it finds the row too.

The video ends with the activity: «finished» empties it (live_shares.py),
so the hour the summary stays shows none.

A video keeps no share going. The live the app made for the Live map stops
when its owner chooses «Nobody» there (live_map._take_back), with a video
or without: what keeps it is a link, somebody it was sent to, everyone in
the Feed or a safety check-in (live_map._KEPT_SQL), and then its video
stays with it.

The row goes with its share (KEEP_ROW after the end), and so with the
account. The log never writes a link or an id.
"""

from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, Response
from psycopg import Connection
from psycopg.rows import DictRow
from pydantic import BaseModel, ConfigDict, Field

from shaperoute_api.access import RateLimiter, refuse
from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    AccountError,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.db import Database
from shaperoute_api.live_shares import (
    MAY_SEE_SQL,
    SHARE_ENDED,
    UNKNOWN_SHARE,
    LiveVideoBody,
)
from shaperoute_api.live_video_link import MAX_LINK_LENGTH, live_video_of
from shaperoute_api.schemas import ErrorBody

# Changes of an account's videos in a minute: a link is pasted by hand.
VIDEO_CHANGES_PER_MINUTE = 20
# What the body takes before the link is read: the link's own limit, and
# room for the blanks around it that the reading takes away.
MAX_BODY_LINK = 4 * MAX_LINK_LENGTH

BAD_LINK = "Use a YouTube or Twitch link."
ADULT_NEEDED = "To add a video, confirm that you are 18 or older."
TOO_MANY_CHANGES = "Too many changes of the video in a minute: wait a moment."

# Whose video a report of `live_video` is about, by the share's id
# (moderation.OWNER_OF): only for who may open the share, and only while
# the share has a video. `since`: from when the video now on is there, so
# that a report of before it counts as one of another video.
REPORTED_OWNER_SQL = (
    "SELECT s.user_id AS owner, v.added_at AS since FROM live_share_videos v"
    " JOIN live_shares s ON s.id = v.share_id"
    " WHERE v.share_id = %(share)s AND v.video_id IS NOT NULL"
    f" AND {MAY_SEE_SQL}"
)


class LiveVideoRequestBody(BaseModel):
    """PUT /me/live-shares/{id}/video:
    packages/shared-types/fixtures/live-video-request.json."""

    model_config = ConfigDict(extra="forbid")

    url: str = Field(min_length=1, max_length=MAX_BODY_LINK)
    """The link as it was pasted. Read and not kept."""
    adult: bool = False
    """«I am 18 or older», said now. Kept from the first time on."""


class LiveVideoStateBody(BaseModel):
    """What the owner's sheet shows:
    packages/shared-types/fixtures/live-video-state.json."""

    video: LiveVideoBody | None
    adult_confirmed: bool


def video_seen(
    conn: Connection[DictRow], share_id: UUID, *, mine: bool
) -> LiveVideoBody | None:
    """The video of the share as one who may open it sees it: None without
    one, and for everyone but the owner (`mine`) when it was hidden."""
    row = conn.execute(
        "SELECT platform, video_id, hidden_at FROM live_share_videos"
        " WHERE share_id = %s",
        (share_id,),
    ).fetchone()
    if row is None or row["video_id"] is None:
        return None
    if row["hidden_at"] is not None and not mine:
        return None
    return LiveVideoBody(platform=row["platform"], id=row["video_id"], mine=mine)


def _adult(conn: Connection[DictRow], user_id: int) -> bool:
    row = conn.execute(
        "SELECT adult_confirmed_at FROM live_map_prefs WHERE user_id = %s",
        (user_id,),
    ).fetchone()
    return row is not None and row["adult_confirmed_at"] is not None


def _say_adult(conn: Connection[DictRow], user_id: int, now: datetime) -> None:
    """«I am 18 or older», kept where the Live map keeps it. Who sees the
    account on the map stays as it is: a new row is «nobody», the same as no
    row, and one already there changes only where the word was missing."""
    conn.execute(
        "INSERT INTO live_map_prefs (user_id, audience, adult_confirmed_at, updated_at)"
        " VALUES (%s, 'nobody', %s, %s)"
        " ON CONFLICT (user_id) DO UPDATE"
        " SET adult_confirmed_at = EXCLUDED.adult_confirmed_at"
        " WHERE live_map_prefs.adult_confirmed_at IS NULL",
        (user_id, now, now),
    )


@dataclass
class LiveVideos:
    """The videos of the live shares, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def state(self, user_id: int, share_id: str) -> LiveVideoStateBody:
        with self.database.connect() as conn:
            share = _owned(conn, user_id, share_id, lock=False)
            return LiveVideoStateBody(
                video=video_seen(conn, share["id"], mine=True),
                adult_confirmed=_adult(conn, user_id),
            )

    def put(
        self, user_id: int, share_id: str, body: LiveVideoRequestBody
    ) -> LiveVideoStateBody:
        """The video of the share, from now on. 422 for a link that is not of
        YouTube or Twitch, and without «I am 18 or older», said now or
        before; 404 for a share that is not the account's, 410 once it has
        ended."""
        video = live_video_of(body.url)
        if video is None:
            raise AccountError(422, "invalid_request", BAD_LINK)
        now = self.now()
        with self.database.connect() as conn:
            # Against the Live map's choice (live_map.choose, which takes
            # this row in the same way, FOR NO KEY UPDATE): one made at the
            # same moment waits, and does not write over the word. NO KEY:
            # a share the account sends in a chat meanwhile only refers to
            # its row, and must not wait here while this waits for the
            # share.
            conn.execute(
                "SELECT 1 FROM users WHERE id = %s FOR NO KEY UPDATE", (user_id,)
            )
            share = _owned(conn, user_id, share_id, lock=True)
            if (
                share["stopped_at"] is not None
                or share["finished_at"] is not None
                or now >= share["expires_at"]
            ):
                raise HTTPException(410, SHARE_ENDED)
            if not _adult(conn, user_id):
                if not body.adult:
                    raise AccountError(422, "invalid_request", ADULT_NEEDED)
                _say_adult(conn, user_id, now)
            # `hidden_at` stays: a video hidden by a report is not shown
            # again by changing it.
            conn.execute(
                "INSERT INTO live_share_videos (share_id, platform, video_id, added_at)"
                " VALUES (%s, %s, %s, %s)"
                " ON CONFLICT (share_id) DO UPDATE SET platform = EXCLUDED.platform,"
                " video_id = EXCLUDED.video_id, added_at = EXCLUDED.added_at",
                (share["id"], video.platform, video.id, now),
            )
        return LiveVideoStateBody(
            video=LiveVideoBody(platform=video.platform, id=video.id, mine=True),
            adult_confirmed=True,
        )

    def remove(self, user_id: int, share_id: str) -> None:
        """Taken off twice, taken off once; an ended share too. The row
        stays, empty: the «Hide» of a report pressed after the video was
        taken off still finds it, and one pressed before stays on it, so
        the video added again is hidden either way."""
        with self.database.connect() as conn:
            share = _owned(conn, user_id, share_id, lock=True)
            conn.execute(
                "UPDATE live_share_videos SET platform = NULL, video_id = NULL"
                " WHERE share_id = %s",
                (share["id"],),
            )


def _owned(
    conn: Connection[DictRow], user_id: int, share_id: str, *, lock: bool
) -> DictRow:
    try:
        wanted = UUID(share_id)
    except ValueError:
        raise HTTPException(404, UNKNOWN_SHARE) from None
    row = conn.execute(
        "SELECT id, stopped_at, finished_at, expires_at FROM live_shares"
        " WHERE id = %s AND user_id = %s" + (" FOR UPDATE" if lock else ""),
        (wanted, user_id),
    ).fetchone()
    if row is None:
        raise HTTPException(404, UNKNOWN_SHARE)
    return row


# --- The endpoints ---


def live_videos_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> LiveVideos:
    """In the database of the accounts, on the same clock."""
    return LiveVideos(accounts.database, accounts.now)


Videos = Annotated[LiveVideos, Depends(live_videos_of)]
Me = Annotated[UserBody, Depends(current_user)]
NOT_THERE: dict[int | str, dict[str, Any]] = {404: {"model": ErrorBody}}


def live_video_routes() -> APIRouter:
    router = APIRouter(tags=["live"], responses=ACCOUNT_ERRORS)

    @router.get(
        "/me/live-shares/{share_id}/video",
        response_model=LiveVideoStateBody,
        responses=NOT_THERE,
    )
    def live_video(share_id: str, videos: Videos, user: Me) -> LiveVideoStateBody:
        return videos.state(user.id, share_id)

    @router.put(
        "/me/live-shares/{share_id}/video",
        response_model=LiveVideoStateBody,
        responses={
            **NOT_THERE,
            410: {"model": ErrorBody},
            429: {"model": ErrorBody},
        },
    )
    def put_live_video(
        request: Request,
        share_id: str,
        body: LiveVideoRequestBody,
        videos: Videos,
        user: Me,
    ) -> Any:
        limiter: RateLimiter = request.app.state.live_video_limiter
        wait = limiter.wait_s(str(user.id))
        if wait > 0:
            return refuse(
                429,
                "too_many_requests",
                TOO_MANY_CHANGES,
                **{"Retry-After": str(math.ceil(wait))},
            )
        return videos.put(user.id, share_id, body)

    @router.delete(
        "/me/live-shares/{share_id}/video", status_code=204, responses=NOT_THERE
    )
    def remove_live_video(share_id: str, videos: Videos, user: Me) -> Response:
        videos.remove(user.id, share_id)
        return Response(status_code=204)

    return router


def install_live_videos(app: FastAPI) -> None:
    """From install_live_shares, after its own routes."""
    app.state.live_video_limiter = RateLimiter(VIDEO_CHANGES_PER_MINUTE)
    app.include_router(live_video_routes())
