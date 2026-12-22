"""What the savers of a workout added from Apple Health share (TASK-672,
ADR-0489): a workout another app or a watch wrote there is over when the
phone reads it, so it ends before now. The day a recording may be ahead
(activities.CLOCK_AHEAD) is for a phone whose clock is wrong while it
records; here only the few minutes two clocks may differ by."""

from __future__ import annotations

from datetime import datetime, timedelta

HEALTH_AHEAD = timedelta(minutes=5)


def ends_later(ended_at: datetime, now: datetime) -> bool:
    """Whether a workout of another app ends after now, past the margin."""
    return ended_at > now + HEALTH_AHEAD
