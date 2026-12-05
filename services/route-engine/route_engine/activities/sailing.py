"""Sailing on a lake or the sea (TASK-533 part G, ADR-0448)."""

from route_engine.activities.base import Activity

# 2-10 nautical miles (1 NM = 1852 m), the user's choice of 2026-12-05: up to
# 10 on a lake, up to 5 at sea (sailing.SEA_DISTANCE_M), a shape of the
# catalogue. The contract keeps metres; the app writes nautical miles.
ACTIVITY = Activity("sailing", (3_704, 18_520), on_water=True)
