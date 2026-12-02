"""A surf session, recorded without a shape (TASK-533 part A, ADR-0428, the
user's choices «Tutti e quattro insieme» and «La vela disegna, gli altri no»
of 2026-12-02): the waves decide where a board goes. Out of the shape game
and without personal bests on the server: its waves are counted on the
phone from the track, and its records are worked out from the outings.
Strava calls it "Surfing"; its GPX says "surfing" in <type> (technical
values chosen by the agent, which the user may change: one line here)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(
    activity="surfing",
    strava_type="Surfing",
    record_only=True,
    gpx_type="surfing",
)
