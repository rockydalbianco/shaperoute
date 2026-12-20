"""The match of a post of basketball, tennis or padel (TASK-552 part L,
ADR-0436): what such a post shows in the Feed besides the run's time and
metres, as match_posts.py does for football.

GET /drawings/{id}/court-match gives, to whoever sees the drawing
(drawings.drawing_seen_sql) from an app that reads its run (a match
indoors only for one that reads `indoor_court`, reads.py), the score, the
two teams as the player wrote them, for tennis its format, for tennis and
padel the games of each set and, for basketball, the player's own points
counted from the taps; to an app that says `court_heat` (part J1), the
court and its heat map when the match keeps them. Never the position,
the taps one by one or the periods: the post does not show them.
Otherwise 404, the same for a drawing that is not there, one not seen,
a run saved without its match, and one whose match is not a court's (a
football match kept when the post's sport was changed to tennis).

Its own endpoint, apart from /drawings/{id}/match: an app of before asks
that one for football alone, and never this one. One query a post; the app
asks it only for a post on the screen, as it does for football.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, get_args
from uuid import UUID

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel, SerializerFunctionWrapHandler, model_serializer

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    Accounts,
    UserBody,
    accounts_of,
    current_user,
)
from shaperoute_api.court_matches import (
    COURT_HEAT_ZONES,
    COURT_SPORTS,
    CourtFormat,
    CourtPitchSavedBody,
    CourtSetBody,
    CourtSport,
    own_points,
    reads_court_heat,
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
    court: CourtPitchSavedBody | None = None
    """Part J1: to an app that says `court_heat`, the court the match
    keeps. Left out otherwise."""
    heat: list[int] | None = None
    """Part J1: with the court, the seconds in each zone of half of it.
    Left out otherwise."""

    @model_serializer(mode="wrap")
    def _without_the_court(self, handler: SerializerFunctionWrapHandler):  # type: ignore[no-untyped-def]
        # Without `court_heat`, or without a court, the answer is the one
        # of before, as GET /me/court-matches/{key}.
        answer: dict[str, Any] = handler(self)
        for name in ("court", "heat"):
            if answer.get(name) is None:
                answer.pop(name, None)
        return answer


COURT_FORMATS: tuple[str, ...] = get_args(CourtFormat)


def of_a_court(row: Mapping[str, Any]) -> bool:
    """True for a match a court sport saved. Changing a post's sport
    (PUT /me/activities/{key}/drawing) keeps the match of the sport before:
    one of football has its format («eleven») and its heat map of the pitch,
    and is not shown as a court's."""
    if row["format"] is not None and row["format"] not in COURT_FORMATS:
        return False
    heat = row["heat"]
    return heat is None or len(heat) == COURT_HEAT_ZONES.get(row["activity"])


COURT_MATCH_POST_SQL = (
    "SELECT r.activity, r.track IS NULL AS indoor, m.format, m.team,"
    " m.opponent, m.score_us, m.score_them, m.sets, m.events, m.pitch, m.heat"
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
        self,
        viewer_id: int,
        drawing_id: str,
        reads: Reads = EVERYTHING,
        court_heat: bool = False,
    ) -> CourtMatchPostBody | None:
        """The match of a drawing `viewer_id` sees, of a run `reads` shows;
        None otherwise. Its court and heat map only with `court_heat`."""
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
        if row is None or not of_a_court(row):
            return None
        basketball = row["activity"] == "basketball"
        taps = Counter(event["kind"] for event in row["events"] or [])
        kept = court_heat and row["pitch"] is not None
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
            court=CourtPitchSavedBody(**row["pitch"]) if kept else None,
            heat=row["heat"] if kept else None,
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
        drawing_id: str, request: Request, posts: Posts, user: Me, reads: Shown
    ) -> CourtMatchPostBody:
        match = posts.of_drawing(
            user.id, drawing_id, reads, court_heat=reads_court_heat(request)
        )
        if match is None:
            raise HTTPException(404, NO_COURT_MATCH_POST)
        return match

    return router


def install_court_match_posts(app: FastAPI) -> None:
    """Without a database the endpoint answers 503, as the others of the
    accounts."""
    app.include_router(court_match_post_routes())
