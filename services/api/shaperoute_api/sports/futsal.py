"""A five-a-side match («Calcetto»), recorded without a shape (TASK-552
part A, ADR-0436, the user's choices of 2026-12-04): as a football match on
a smaller pitch, often indoors. Out of the shape game and without personal
bests on the server. A match indoors, without a track, and the match itself
(score, goals, position, team) come with part B; until then it is saved with
its track. Strava has no five-a-side: it calls it "Soccer", as a football
match; its GPX says "futsal" in <type> (technical values chosen by the
agent, which the user may change: one line here)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(
    activity="futsal",
    strava_type="Soccer",
    record_only=True,
    gpx_type="futsal",
)
