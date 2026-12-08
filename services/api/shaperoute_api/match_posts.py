"""The match of a post (TASK-552 part G1, ADR-0436, part 0 choice 11): what
the post of a football or five-a-side match shows in the Feed besides the
run's time and metres.

GET /drawings/{id}/match gives, to whoever sees the drawing
(drawings.drawing_seen_sql) from an app that reads its run (a match indoors
only for one that reads them, reads.py), the score, the two teams as the
player wrote them, the minute of each of the player's goals and, for a match
outdoors with a pitch, the pitch and the heat map drawn on it. Never the
position, the cards or the assists: the post does not show them. Otherwise
404, as for a drawing that is not there, and for a run saved without its
match.

The minute is the app's (match/matchState.ts, minuteOf): counted from its
half's whistle, the first minute is 1; in the second half after as many
minutes as the first half lasted. A goal added at the end, on the summary's
+, has none.
"""

from __future__ import annotations

import math
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any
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
from shaperoute_api.db import Database
from shaperoute_api.drawings import drawing_seen_sql
from shaperoute_api.matches import (
    MATCH_SPORTS,
    MatchFormat,
    MatchPitchSavedBody,
    MatchSport,
)
from shaperoute_api.reads import EVERYTHING, Reads, Shown
from shaperoute_api.schemas import ErrorBody

NO_MATCH_POST = "No match to show for this drawing."


class MatchPostBody(BaseModel):
    """GET /drawings/{id}/match: packages/shared-types/fixtures/match-post.json."""

    activity: MatchSport
    indoor: bool
    """A match without a track (part B6): no pitch, its metres estimated."""
    format: MatchFormat | None = None
    team: str | None = None
    opponent: str | None = None
    score_us: int
    score_them: int
    goals: list[int | None]
    """The minute of each of the player's goals, in their order; null for
    one added at the end."""
    pitch: MatchPitchSavedBody | None = None
    heat: list[int] | None = None


def goal_minutes(
    halves: list[Mapping[str, Any]], events: list[Mapping[str, Any]]
) -> list[int | None]:
    """The minutes of the goals, in the order they were tapped: the timed
    ones by their half, then those added at the end."""
    first = math.floor((halves[0]["to_s"] - halves[0]["from_s"]) / 60) if halves else 0

    def minute(event: Mapping[str, Any]) -> int | None:
        half, second = event.get("half"), event.get("second")
        if half is None or second is None:
            return None
        in_half = math.floor(second / 60) + 1
        return in_half if half == 1 else first + in_half

    goals = [event for event in events if event.get("kind") == "goal"]
    timed = sorted(
        (event for event in goals if minute(event) is not None),
        key=lambda event: (event["half"], event["second"]),
    )
    untimed = [event for event in goals if minute(event) is None]
    return [minute(event) for event in [*timed, *untimed]]


MATCH_POST_SQL = (
    "SELECT r.activity, r.track IS NULL AS indoor, m.format, m.team,"
    " m.opponent, m.score_us, m.score_them, m.halves, m.events, m.pitch,"
    " m.heat"
    " FROM drawings d"
    " JOIN runs r ON r.id = d.run_id"
    " JOIN run_matches m ON m.run_id = r.id"
)


@dataclass
class MatchPosts:
    """The matches of posts, in the database of the accounts."""

    database: Database
    now: Callable[[], datetime]

    def of_drawing(
        self, viewer_id: int, drawing_id: str, reads: Reads = EVERYTHING
    ) -> MatchPostBody | None:
        """The match of a drawing `viewer_id` sees, of a run `reads` shows;
        None otherwise."""
        try:
            wanted = UUID(drawing_id)
        except ValueError:
            return None
        with self.database.connect() as conn:
            row = conn.execute(
                MATCH_POST_SQL + f" WHERE d.id = %s AND {drawing_seen_sql('%s')}"
                " AND r.activity = ANY(%s)"
                f" AND {reads.sql('r.activity', 'r.track IS NOT NULL')}",
                (wanted, viewer_id, list(MATCH_SPORTS)),
            ).fetchone()
        if row is None:
            return None
        return MatchPostBody(
            activity=row["activity"],
            indoor=row["indoor"],
            format=row["format"],
            team=row["team"],
            opponent=row["opponent"],
            score_us=row["score_us"],
            score_them=row["score_them"],
            goals=goal_minutes(row["halves"], row["events"]),
            pitch=None if row["pitch"] is None else MatchPitchSavedBody(**row["pitch"]),
            heat=row["heat"],
        )


# --- The endpoint ---


def match_posts_of(
    accounts: Annotated[Accounts, Depends(accounts_of)],
) -> MatchPosts:
    """In the database of the accounts, on the same clock."""
    return MatchPosts(accounts.database, accounts.now)


Posts = Annotated[MatchPosts, Depends(match_posts_of)]
Me = Annotated[UserBody, Depends(current_user)]


def match_post_routes() -> APIRouter:
    router = APIRouter(tags=["matches"], responses=ACCOUNT_ERRORS)

    @router.get(
        "/drawings/{drawing_id}/match",
        responses={404: {"model": ErrorBody}},
    )
    def drawing_match(
        drawing_id: str, posts: Posts, user: Me, reads: Shown
    ) -> MatchPostBody:
        match = posts.of_drawing(user.id, drawing_id, reads)
        if match is None:
            raise HTTPException(404, NO_MATCH_POST)
        return match

    return router


def install_match_posts(app: FastAPI) -> None:
    """Without a database the endpoint answers 503, as the others of the
    accounts."""
    app.include_router(match_post_routes())
