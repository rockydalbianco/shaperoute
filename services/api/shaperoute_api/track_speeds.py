"""The most each sport goes, for the cleaning of its track (TASK-707,
ADR-0511): a position that asks for more is a jump of the GPS.

The engine cleans every track with a runner's limit unless it is told
another (track_score.clean_track, 12 m/s): a day on fast pistes was kept a
seventh shorter, and a ride that ended downhill ended ten minutes before.

A sport that goes faster has its own here, each a number the phone or the API
already takes for the GPS's mistake elsewhere. It need not be close to what
people do: under it a jump still goes, because the track comes back from it
(track_score._is_jump).

Every other sport keeps a runner's, a new one too until it has a line here
(test_track_speeds.py asks for the choice). So do a run, a walk, a hike,
snowshoes, a skate and a wheelchair: the rules of the game count on it
(game_rules.py).
"""

from __future__ import annotations

from route_engine.track_score import MAX_SPEED_MPS

from shaperoute_api.sports.cycling import BY_BIKE_KMH

# 90 km/h: over it, a step is a jump for the personal bests of every kind of
# bike too (ADR-0312). A higher limit would keep steps that cost a ride the
# best of the whole stretch around them.
BY_BIKE_MPS = BY_BIKE_KMH / 3.6
# 200 km/h: over it the phone's day on the snow says it is the GPS, not a
# skier (MAX_SKI_MPS, apps/mobile/src/activities/snowDay.ts).
ON_PISTE_MPS = 200 / 3.6
# 70 knots, above every sailing record: over it the phone's top speed on the
# water says it is the GPS, not a boat nor a board (MAX_WATER_MPS,
# apps/mobile/src/water/topSpeed.ts).
ON_WATER_MPS = 36.0
# 180 km/h over the ground: the fastest wing in the strongest wind the phone
# believes, 25 m/s each (apps/mobile/src/air/wind.ts).
IN_THE_AIR_MPS = 50.0

FAST_SPORTS_MPS: dict[str, float] = {
    "cycling": BY_BIKE_MPS,
    "mountain_biking": BY_BIKE_MPS,
    "gravel_biking": BY_BIKE_MPS,
    "e_biking": BY_BIKE_MPS,
    # Downhill on narrow skis is no faster than on a bike.
    "xc_skiing": BY_BIKE_MPS,
    "skiing": ON_PISTE_MPS,
    "ski_touring": ON_PISTE_MPS,
    "sailing": ON_WATER_MPS,
    "windsurfing": ON_WATER_MPS,
    "kitesurfing": ON_WATER_MPS,
    "surfing": ON_WATER_MPS,
    "paragliding": IN_THE_AIR_MPS,
}


def max_speed_mps(activity: str) -> float:
    """The most `activity` goes, in m/s: a runner's for a sport with no line
    of its own."""
    return FAST_SPORTS_MPS.get(activity, MAX_SPEED_MPS)
