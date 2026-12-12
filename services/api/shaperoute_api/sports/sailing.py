"""An outing under sail (TASK-533, ADR-0428): recorded without a shape since
part A (the user's choices «Tutti e quattro insieme» and «Vela subito
registrata, "Disegna" dopo» of 2026-12-02). Since part G2b the API also
draws it, a shape of the catalogue on the water, 2-10 nautical miles, up to 5
at sea, in a sailor's band (ADR-0448, the user's choices of 2026-12-05), read
only from the water files of the server (shaperoute_api/sailing.py); the app
plans it with part G3, and until then records it without a shape, as the
contract says (record_only, run-activities.json). Out of the shape game and
without personal bests on the server: its speeds are the wind's, and its
records are worked out from the outings. Strava calls it "Sail"; its GPX
says "sailing" in <type> (technical values chosen by the agent, which the
user may change: one line here)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(
    activity="sailing",
    strava_type="Sail",
    description="sailing on a lake beyond 150 m of the shore, or at sea "
    "between 300 m and 1 NM of it and up to 5 NM, 2-10 NM, from a start on the "
    "shore, a shape of the catalogue only, where the server keeps the water "
    "(TASK-533)",
    record_only=True,
    gpx_type="sailing",
)
