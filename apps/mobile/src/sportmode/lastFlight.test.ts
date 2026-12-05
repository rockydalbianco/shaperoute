import calendar from "@shaperoute/shared-types/fixtures/activity-calendar.json";
import type { ActivityCalendar, CalendarActivity } from "@shaperoute/shared-types";

import { lastFlightLine, latestFlightOf, monthToAsk } from "./LastFlight";

// «Last flight» of the paragliding mode (TASK-526 part C): from the
// calendar of the flights, this month's latest, else the most recent month
// with flights among the twelve of `trend`.

const base = calendar as ActivityCalendar;
const flight = (
  id: string,
  fields: Partial<CalendarActivity> = {},
): CalendarActivity => ({
  ...base.days[0].activities[0],
  activity: "paragliding",
  id,
  ...fields,
});
const months = (counts: number[]) =>
  counts.map((count, i) => ({
    month: `2026-${String(i + 1).padStart(2, "0")}`,
    count,
    distance_m: 0,
    duration_s: 0,
  }));
/** November 2026 of the flights: `days`, and the year up to it. */
const november = (
  days: ActivityCalendar["days"],
  counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
): ActivityCalendar => ({
  ...base,
  month: "2026-11",
  sport: "paragliding",
  days,
  trend: [
    ...months(counts),
    { month: "2026-11", count: days.length, distance_m: 0, duration_s: 0 },
  ],
});

test("the latest flight is the last of the last day", () => {
  const month = november([
    { day: 8, activities: [flight("a")] },
    { day: 22, activities: [flight("b"), flight("c")] },
  ]);
  expect(latestFlightOf(month)?.id).toBe("c");
  expect(monthToAsk(month)).toBeNull();
});

test("none this month: the most recent month with flights is asked", () => {
  expect(monthToAsk(november([], [0, 0, 0, 0, 2, 0, 0, 3, 0, 0, 0]))).toBe("2026-08");
  expect(latestFlightOf(november([]))).toBeNull();
});

test("no flight in the year: nothing to ask", () => {
  expect(monthToAsk(november([]))).toBeNull();
});

test("the line: time, distance, name or place", () => {
  expect(
    lastFlightLine(
      flight("a", {
        duration_s: 4_320,
        distance_m: 34_000,
        title: null,
        place: "Monte Cucco",
      }),
      "km",
    ),
  ).toBe("1:12:00 · 34.00 km · Monte Cucco");
  expect(
    lastFlightLine(
      flight("a", { duration_s: 600, distance_m: 0, title: " ", place: null }),
      "km",
    ),
  ).toBe("10:00 · 0.00 km");
  expect(
    lastFlightLine(flight("a", { title: "Sunday XC", place: "Bassano" }), "mi"),
  ).toMatch(/ mi · Sunday XC$/);
});
