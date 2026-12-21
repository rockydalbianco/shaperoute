import type { CalendarActivity } from "@shaperoute/shared-types";

import { weekFrom } from "../stretch/useStretchWeek";
import { lastSessionLine, YOGA } from "./useYogaWeek";

// The week of yoga (TASK-531 part B3): the stretching home's week, counted
// on the sessions saved as `yoga`, with the last of them.

/** 2026-12-03 is a Thursday; the week began on Monday the 30th of November. */
const at = (month: number, day: number, hour: number) =>
  new Date(2026, month, day, hour);

function activity(sport: string, began: Date, minutes: number): CalendarActivity {
  return {
    id: `${sport}-${began.getTime()}`,
    activity: sport,
    started_at: began.toISOString(),
    distance_m: 0,
    duration_s: minutes * 60,
    kcal: null,
    tracked: false,
    shape: null,
    word: null,
    title: null,
    place: null,
  } as CalendarActivity;
}

describe("the week of yoga", () => {
  it("counts the yoga sessions, not the stretching ones", () => {
    const week = weekFrom(
      [
        activity("yoga", at(10, 30, 7), 10),
        activity("stretching", at(11, 1, 7), 5),
        activity("yoga", at(11, 2, 21), 8),
        activity("running", at(11, 3, 8), 40),
      ],
      at(11, 3, 12),
      YOGA,
    );
    expect(week.days).toEqual([true, false, true, false, false, false, false]);
    expect(week.sessions).toBe(2);
    expect(week.minutes).toBe(18);
    // The last of any sport, as «Today» of stretching wants it.
    expect(week.last?.sport).toBe("running");
    // The last of yoga: yesterday evening's.
    expect(week.lastSession).toEqual({
      startedAt: at(11, 2, 21).toISOString(),
      seconds: 480,
    });
  });

  it("has no last session without one", () => {
    const week = weekFrom(
      [activity("stretching", at(11, 1, 7), 5)],
      at(11, 3, 12),
      YOGA,
    );
    expect(week.sessions).toBe(0);
    expect(week.lastSession).toBeNull();
  });
});

describe("the line of the last session", () => {
  const now = at(11, 3, 12);
  const last = (began: Date, seconds: number) => ({
    startedAt: began.toISOString(),
    seconds,
  });

  it("says the day and the minutes", () => {
    expect(lastSessionLine(last(at(11, 2, 21), 600), now)).toBe("Yesterday · 10 min");
    expect(lastSessionLine(last(at(11, 3, 7), 470), now)).toBe("Today · 8 min");
  });

  it("says a minute at least", () => {
    expect(lastSessionLine(last(at(11, 3, 7), 20), now)).toBe("Today · 1 min");
  });
});
