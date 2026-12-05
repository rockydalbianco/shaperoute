import { outingOn } from "../sportmode/testing";
import {
  waterBestKinds,
  waterBestsOf,
  waterBestValue,
  waterDistanceLabel,
  waterMonthLine,
  waterMonthOf,
  waterSpeedLabel,
} from "./waterOutings";

// What «Today» of the four sports on the water shows (TASK-533 part C): this
// month and the bests, from the outings of the last year.

/** Fri 4 Dec 2026. */
const TODAY = new Date(2026, 11, 4);
const out = (id: string, day: Date, fields = {}) =>
  outingOn(id, day, { climb_m: null, top_m: null, ...fields });

test("this month's outings: how many, how far, how long", () => {
  const outings = [
    out("w1", new Date(2026, 11, 3), { distance_m: 18_600, duration_s: 6_120 }),
    out("w2", new Date(2026, 11, 1), { distance_m: 10_000, duration_s: 3_600 }),
    out("w3", new Date(2026, 10, 28), { distance_m: 50_000, duration_s: 9_000 }),
  ];
  expect(waterMonthOf(outings, TODAY)).toEqual({
    count: 2,
    distance_m: 28_600,
    duration_s: 9_720,
  });
  const month = waterMonthOf(outings, TODAY);
  expect(waterMonthLine("windsurfing", month, "km")).toBe("28.60 km · 2 h 42 min");
  // A boat in nautical miles; a surf session its time alone.
  expect(waterMonthLine("sailing", month, "km")).toBe("15.44 NM · 2 h 42 min");
  expect(waterMonthLine("surfing", month, "km")).toBe("2 h 42 min");
});

test("speeds in knots under sail, in km/h or mph on a surfboard", () => {
  expect(waterSpeedLabel("kitesurfing", 14.1, "km")).toBe("27.4 kn");
  expect(waterSpeedLabel("kitesurfing", 14.1, "mi")).toBe("27.4 kn");
  expect(waterSpeedLabel("surfing", 6.53, "km")).toBe("23.5 km/h");
  expect(waterSpeedLabel("surfing", 6.53, "mi")).toBe("14.6 mph");
  expect(waterDistanceLabel("sailing", 13_520, "mi")).toBe("7.30 NM");
  expect(waterDistanceLabel("windsurfing", 18_600, "km")).toBe("18.60 km");
});

test("the bests: top speed and longest outing, the surf's waves first", () => {
  expect(waterBestKinds("windsurfing")).toEqual(["topSpeed", "longest"]);
  expect(waterBestKinds("surfing")).toEqual([
    "waves",
    "longestWave",
    "topSpeed",
    "longest",
  ]);
  const outings = [
    out("s1", new Date(2026, 11, 2), {
      top_speed_mps: 6.53,
      waves: 6,
      longest_wave_m: 124,
      duration_s: 4_320,
    }),
    out("s2", new Date(2026, 10, 20), {
      top_speed_mps: 7.1,
      waves: 6,
      longest_wave_m: 90,
      duration_s: 3_000,
    }),
    // Saved before part C1: no figures, it holds only what it has.
    out("s3", new Date(2026, 9, 12), { duration_s: 5_400 }),
  ];
  const bests = waterBestsOf(outings, "surfing");
  expect(bests.map((best) => [best.kind, best.outing.id])).toEqual([
    // A tie stays with the earlier outing.
    ["waves", "s2"],
    ["longestWave", "s1"],
    ["topSpeed", "s2"],
    ["longest", "s3"],
  ]);
  expect(bests.map((best) => waterBestValue(best, "surfing", "km"))).toEqual([
    "6",
    "124 m",
    "25.6 km/h",
    "1 h 30 min",
  ]);
});

test("a best nobody holds is left out", () => {
  const before = [out("o1", new Date(2026, 11, 1), { duration_s: 0 })];
  expect(waterBestsOf(before, "sailing")).toEqual([]);
  expect(waterBestsOf([], "surfing")).toEqual([]);
});
