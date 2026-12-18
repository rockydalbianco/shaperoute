"""The match of a post of basketball, tennis or padel (TASK-552 part L,
ADR-0436): what such a post shows in the Feed besides the run's time and
metres, as match_posts.py does for football.

GET /drawings/{id}/court-match gives, to whoever sees the drawing
(drawings.drawing_seen_sql) from an app that reads its run (a match
indoors only for one that reads `indoor_court`, reads.py), the score, the
two teams as the player wrote them, for tennis its format, for tennis and
padel the games of each set and, for basketball, the player's own points
counted from the taps. Never the position, the taps one by one or the
periods: the post does not show them. Otherwise 404, the same for a
drawing that is not there, one not seen, and a run saved without its
match.

Its own endpoint, apart from /drawings/{id}/match: an app of before asks
that one for football alone, and never this one. One query a post; the app
asks it only for a post on the screen, as it does for football.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException
from pydantic import BaseModel

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.court_matches import (
    COURT_SPORTS,
    CourtFormat,
    CourtSetBody,
    CourtSport,
    own_points,
)
from shaperoute_api.db import Database
from shaperoute_api.drawings import drawing_seen_sql
from shaperoute_api.reads import EVERYTHING, Reads, Shown
from shaperoute_api.schemas import ErrorBody

NO_COURT_MATCH_POST = "No match to show for this drawing."


class CourtMatchPostBody(BaseModel):
    """GET /drawings/{id}/court-match:
    packages/shared-types/fixtures/court-match-post.json."""

    activity: CourtSport
    indoor: bool
    """A match without a track (part D1b): its metres estimated."""
    format: CourtFormat | None = None
    team: str | None = None
    opponent: str | None = None
    score_us: int
    score_them: int
    sets: list[CourtSetBody] | None = None
    """Tennis and padel; null for basketball."""
    points: int | None = None
    """Basketball: the player's own points, from the taps."""


COURT_MATCH_POST_SQL = (
    "SELECT r.activity, r.track IS NULL AS indoor, m.format, m.team,"
    " m.opponent, m.score_us, m.score_them, m.sets, m.events"
    " FROM drawings d"
    " JOIN runs r ON r.id = d.run_id"
    " JOIN run_matches m ON m.run_id = r.id"
)


@dataclass
class CourtMatchPosts:
    """The court matches of posts, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def of_drawing(
        self, viewer_id: int, drawing_id: str, reads: Reads = EVERYTHING
    ) -> CourtMatchPostBody | None:
        """The match of a drawing `viewer_id` sees, of a run `reads` shows;
        None otherwise."""
        try:
            wanted = UUID(drawing_id)
        except ValueError:
            return None
        with self.database.connect() as conn:
            row = conn.execute(
                COURT_MATCH_POST_SQL + f" WHERE d.id = %s AND {drawing_seen_sql('%s')}"
                " AND r.activity = ANY(%s)"
                f" AND {reads.sql('r.activity', 'r.track IS NOT NULL')}",
                (wanted, viewer_id, list(COURT_SPORTS)),
            ).fetchone()
        if row is None:
            return None
        basketball = row["activity"] == "basketball"
        taps = Counter(event["kind"] for event in row["events"] or [])
        return CourtMatchPostBody(
            activity=row["activity"],
            indoor=row["indoor"],
            format=row["format"],
            team=row["team"],
            opponent=row["opponent"],
            score_us=row["score_us"],
            score_them=row["score_them"],
            sets=None if basketball else row["sets"],
            points=own_points(taps) if basketball else None,
        )


# --- The endpoint ---


def court_match_posts_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> CourtMatchPosts:
    """In the database of the accounts, on the same clock."""
    return CourtMatchPosts(accounts.database, accounts.now)


Posts = Annotated[CourtMatchPosts, Depends(court_match_posts_of)]
Me = Annotated[UserBody, Depends(current_user)]


def court_match_post_routes() -> APIRouter:
    router = APIRouter(tags=["matches"], responses=ACCOUNT_ERRORS)

    @router.get(
        "/drawings/{drawing_id}/court-match",
        responses={404: {"model": ErrorBody}},
    )
    def drawing_court_match(
        drawing_id: str, posts: Posts, user: Me, reads: Shown
    ) -> CourtMatchPostBody:
        match = posts.of_drawing(user.id, drawing_id, reads)
        if match is None:
            raise HTTPException(404, NO_COURT_MATCH_POST)
        return match

    return router


def install_court_match_posts(app: FastAPI) -> None:
    """Without a database the endpoint answers 503, as the others of the
    accounts."""
    app.include_router(court_match_post_routes())
