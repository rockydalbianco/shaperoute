"""A yoga session, saved without a track (TASK-531 part B, ADR-0426, the
user's choice «Sì, voce a sé» of 2026-12-02): a sport of its own beside the
stretching, on the same engine. Its practice is stretch_sessions.py's, in
the same table as a stretching routine. No shape, no personal best, never
sent to Strava, as a workout at the gym (strava_type kept for the registry:
"Yoga", technical value chosen by the agent)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(activity="yoga", strava_type="Yoga", trackless=True)
