import { outingOn } from "../sportmode/testing";
import {
  waterBestKinds,
  waterBestsOf,
  waterBestValue,
  waterDistanceLabel,
  waterSpeedLabel,
  waterTileValue,
} from "./waterOutings";

// What «Today» of the four sports on the water shows (TASK-533 part C): this
// month and the bests, from the outings of the last year.

/** Fri 4 Dec 2026. */
const TODAY = new Date(2026, 11, 4);
const out = (id: string, day: Date, fields = {}) =>
  outingOn(id, day, { climb_m: null, top_m: null, ...fields });

test("the tiles of the last outing, «–» for a number the API did not know", () => {
  const outing = out("s1", new Date(2026, 11, 2), {
    distance_m: 3_120,
    duration_s: 4_320,
    top_speed_mps: 6.53,
    waves: 6,
    longest_wave_m: 124,
  });
  expect(waterTileValue("waves", outing, "surfing", "km")).toBe("6");
  expect(waterTileValue("longestWave", outing, "surfing", "km")).toBe("124 m");
  expect(waterTileValue("topSpeed", outing, "surfing", "km")).toBe("23.5 km/h");
  expect(waterTileValue("time", outing, "surfing", "km")).toBe("1 h 12 min");
  expect(waterTileValue("distance", outing, "surfing", "km")).toBe("3.12 km");
  // 3 120 m in 72 min: 2.6 km/h; under sail in knots, a boat's miles nautical.
  expect(waterTileValue("avgSpeed", outing, "surfing", "km")).toBe("2.6 km/h");
  expect(waterTileValue("avgSpeed", outing, "sailing", "km")).toBe("1.4 kn");
  expect(waterTileValue("distance", outing, "sailing", "km")).toBe("1.68 NM");
  const before = out("b1", new Date(2026, 11, 1), { duration_s: 0 });
  expect(waterTileValue("waves", before, "surfing", "km")).toBeNull();
  expect(waterTileValue("topSpeed", before, "windsurfing", "km")).toBeNull();
  expect(waterTileValue("avgSpeed", before, "windsurfing", "km")).toBeNull();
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
