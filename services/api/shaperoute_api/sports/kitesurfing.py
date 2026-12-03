"""A kitesurf session, recorded without a shape (TASK-533 part A, ADR-0428,
the user's choices «Tutti e quattro insieme» and «La vela disegna, gli altri
no» of 2026-12-02), as a windsurf session: a kite goes where the wind lets
it. Out of the shape game and without personal bests on the server: its
records are worked out from the outings. Strava calls it "Kitesurf"; its
GPX says "kitesurfing" in <type> (technical values chosen by the agent,
which the user may change: one line here)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(
    activity="kitesurfing",
    strava_type="Kitesurf",
    record_only=True,
    gpx_type="kitesurfing",
)
