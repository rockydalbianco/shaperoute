"""A football match, 11- or 7-a-side, recorded without a shape (TASK-552
part A, ADR-0436, the user's choices «Tutti e quattro insieme» and «Sì,
così» of 2026-12-04): a player goes where the ball goes. Out of the shape
game and without personal bests on the server. The match itself (score,
goals, position, team) comes with part B; until then a match is saved with
its track, as an outing on the water. Strava calls it "Soccer"; its GPX says
"football" in <type> (technical values chosen by the agent, which the user
may change: one line here)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(
    activity="football",
    strava_type="Soccer",
    record_only=True,
    gpx_type="football",
)
