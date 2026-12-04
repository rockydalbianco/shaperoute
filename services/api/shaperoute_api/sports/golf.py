"""A round of golf, recorded without a shape (TASK-552 part A, ADR-0436, the
user's choices of 2026-12-04): a walk from tee to green, hole by hole. Out
of the shape game and without personal bests on the server. The scorecard
(strokes and putts hole by hole, par, the distance to the green) comes with
its own part (C); until then a round is saved with its track. Strava calls
it "Golf"; its GPX says "golf" in <type> (technical values chosen by the
agent, which the user may change: one line here)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(
    activity="golf",
    strava_type="Golf",
    record_only=True,
    gpx_type="golf",
)
