import { outingOn } from "../sportmode/testing";
import {
  highestIndex,
  OUTING_CHART_COUNT,
  outingMeasureOf,
  outingSeries,
  waterMonthSeconds,
  waterSeasonOf,
} from "./waterSeason";

// The season on the water (TASK-533 part C3): the calendar year, its hours
// month by month and one number for each of the last outings.

/** Sat 5 Dec 2026. */
const TODAY = new Date(2026, 11, 5);
const out = (id: string, day: Date, fields = {}) =>
  outingOn(id, day, { climb_m: null, top_m: null, ...fields });

test("the season is today's calendar year, its waves only where counted", () => {
  const outings = [
    out("s1", new Date(2026, 11, 2), {
      duration_s: 4_320,
      distance_m: 3_120,
      waves: 6,
    }),
    out("s2", new Date(2026, 10, 28), {
      duration_s: 3_600,
      distance_m: 2_650,
      waves: 9,
    }),
    out("s3", new Date(2026, 0, 3), {
      duration_s: 1_800,
      distance_m: 1_000,
      waves: null,
    }),
    out("s4", new Date(2025, 11, 20), {
      duration_s: 9_999,
      distance_m: 9_999,
      waves: 40,
    }),
  ];
  expect(waterSeasonOf(outings, TODAY)).toEqual({
    year: 2026,
    count: 3,
    duration_s: 9_720,
    distance_m: 6_770,
    waves: 15,
  });
  // Under sail no outing counts waves: none, not zero.
  expect(waterSeasonOf([out("w1", new Date(2026, 5, 1))], TODAY).waves).toBeNull();
  expect(waterSeasonOf([], TODAY)).toEqual({
    year: 2026,
    count: 0,
    duration_s: 0,
    distance_m: 0,
    waves: null,
  });
});

test("the hours in the water month by month, January first, always twelve", () => {
  const outings = [
    out("a", new Date(2026, 11, 2), { duration_s: 4_000 }),
    out("b", new Date(2026, 11, 1), { duration_s: 1_000 }),
    out("c", new Date(2026, 6, 14), { duration_s: 7_200 }),
    out("d", new Date(2025, 11, 30), { duration_s: 3_600 }),
  ];
  const months = waterMonthSeconds(outings, TODAY);
  expect(months).toHaveLength(12);
  expect(months[11]).toBe(5_000);
  expect(months[6]).toBe(7_200);
  expect(months.reduce((a, b) => a + b, 0)).toBe(12_200);
  expect(waterMonthSeconds([], TODAY)).toEqual(Array(12).fill(0));
});

test("the chart of each outing: waves on a surfboard, top speed under sail", () => {
  expect(outingMeasureOf("surfing")).toBe("waves");
  expect(outingMeasureOf("sailing")).toBe("topSpeed");
  expect(outingMeasureOf("windsurfing")).toBe("topSpeed");
  expect(outingMeasureOf("kitesurfing")).toBe("topSpeed");
});

test("the last outings that know the measure, oldest first, at most eight", () => {
  // Newest first, as the API gives them; one without a top speed.
  const outings = Array.from({ length: 11 }, (_, i) =>
    out(`w${i}`, new Date(2026, 10, 30 - i), {
      top_speed_mps: i === 2 ? null : 10 + i,
    }),
  );
  const series = outingSeries(outings, "windsurfing");
  expect(series).toHaveLength(OUTING_CHART_COUNT);
  expect(series.map((p) => p.outing.id)).toEqual([
    "w8",
    "w7",
    "w6",
    "w5",
    "w4",
    "w3",
    "w1",
    "w0",
  ]);
  expect(series[7].value).toBe(10);
  const surf = [
    out("s1", new Date(2026, 11, 2), { waves: 6, top_speed_mps: 6 }),
    out("s2", new Date(2026, 11, 1), { waves: null, top_speed_mps: 7 }),
  ];
  expect(outingSeries(surf, "surfing").map((p) => p.value)).toEqual([6]);
});

test("the highest point is the later of two equal", () => {
  const points = [3, 9, 4, 9, 2].map((value, i) => ({
    outing: out(`p${i}`, new Date(2026, 10, i + 1)),
    value,
  }));
  expect(highestIndex(points)).toBe(3);
  expect(highestIndex([])).toBe(-1);
});
