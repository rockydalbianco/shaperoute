"""A pilates session, saved without a track (TASK-676 part A, ADR-0492, the
user's choice «No, sport completo» of 2026-12-23): a sport of its own beside
the stretching and yoga, on the mat and on the equipment. What it followed is
stretch_sessions.py's, in the same table as a stretching routine. No shape,
no personal best, never sent to Strava, as a workout at the gym (strava_type
kept for the registry: "Pilates", a SportType of developers.strava.com)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(activity="pilates", strava_type="Pilates", trackless=True)
