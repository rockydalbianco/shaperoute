"""An outing under sail, recorded without a shape (TASK-533 part A,
ADR-0428, the user's choices «Tutti e quattro insieme» and «Vela subito
registrata, "Disegna" dopo» of 2026-12-02): a boat goes where the wind lets
it. Out of the shape game and without personal bests on the server: its
speeds are the wind's, and its records are worked out from the outings. It
will draw shapes on the water in a part of its own (G); until then it is
recorded only. Strava calls it "Sail"; its GPX says "sailing" in <type>
(technical values chosen by the agent, which the user may change: one line
here)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(
    activity="sailing",
    strava_type="Sail",
    record_only=True,
    gpx_type="sailing",
)
