"""The way tags the foot and bike graphs keep for the quality factor
(TASK-601, ADR-0467; route_engine/quality.py reads them). Not a network:
data the networks share, here so that a register imports nothing that draws
(tests/test_sport_registry.py)."""

from __future__ import annotations

SIDEWALK_KEYS = ("sidewalk", "sidewalk:both", "sidewalk:left", "sidewalk:right")
# Besides OSMnx's own `highway` and `maxspeed`.
QUALITY_TAGS = ("lit", *SIDEWALK_KEYS)
# Graph attribute: its edges kept QUALITY_TAGS when it was built.
TAGGED = "quality_tags"
