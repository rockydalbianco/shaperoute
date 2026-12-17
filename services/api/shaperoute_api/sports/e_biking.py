"""An e-bike ride, drawn as a ride on the bike network (TASK-605 part A1,
ADR-0471): a ride's zones, bests of its own."""

from __future__ import annotations

from shaperoute_api.sports.base import ApiSport
from shaperoute_api.sports.cycling import BY_BIKE

# The bike network's zones, as a gravel ride has (route_engine/walking.py).
# Its bests are a ride's distances and rules, apart from a ride's (the
# user's choice 2): a motor's help is no ride's legs. Strava calls it
# "EBikeRide"; its GPX says "e_biking" in <type>, as a gravel ride's says
# its own (decided by the agent on the user's behalf).
SPORT = ApiSport(
    activity="e_biking",
    strava_type="EBikeRide",
    description="e_biking is drawn as cycling, on the bike network (TASK-605)",
    bests=BY_BIKE,
    gpx_type="e_biking",
)
