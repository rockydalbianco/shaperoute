"""A padel match, always doubles, recorded without a shape (TASK-552 part A,
ADR-0436, the user's choice «Sì, così» of 2026-12-04 to tennis and padel):
a player stays on a side of a walled court. Out of the shape game and
without personal bests on the server. The match itself (sets and games, the
side played) comes with its own part (H); until then a match is saved with
its track. Strava calls it "Padel"; its GPX says "padel" in <type>
(technical values chosen by the agent, which the user may change: one line
here)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(
    activity="padel",
    strava_type="Padel",
    record_only=True,
    gpx_type="padel",
)
