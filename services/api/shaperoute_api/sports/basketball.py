"""A basketball game, recorded without a shape (TASK-552 part A, ADR-0436,
the user's choices of 2026-12-04): mostly indoors, on a court. Out of the
shape game and without personal bests on the server. A game indoors,
without a track (its distance estimated from the steps, the user's choice
«Km stimati dai passi»), and the game itself (score, points, position,
team) come with part B; until then it is saved with its track. Strava calls
it "Basketball"; its GPX says "basketball" in <type> (technical values
chosen by the agent, which the user may change: one line here)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(
    activity="basketball",
    strava_type="Basketball",
    record_only=True,
    gpx_type="basketball",
)
