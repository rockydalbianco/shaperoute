"""A match of ice hockey, saved without a track (TASK-692 part A, ADR-0505,
the user's choice «Sì, senza km» of 2026-12-25): on a rink indoors, with the
phone on the bench. What it has besides its run is ice_hockey_matches.py's.
No shape, no personal best, never sent to Strava (strava_type kept for the
registry: "IceSkate", technical value chosen by the agent)."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport

SPORT = ApiSport(activity="ice_hockey", strava_type="IceSkate", trackless=True)
