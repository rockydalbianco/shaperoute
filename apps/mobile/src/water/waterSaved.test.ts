/**
 * An outing on the water once saved (TASK-533 part B): its line in «My
 * activities» and the summary of its post say knots under sail, on a
 * windsurf and with a kite, nautical miles for a boat, km/h for a surf
 * session; no table of kilometres and no climb for any of them.
 */
import type { FeedPost } from "@shaperoute/shared-types";

import { runFacts, sportPaceLabel } from "../activities/activityText";
import { shownPost } from "../feed/feedPosts";
import { summaryRows } from "../feed/postSections";
import { postMetrics } from "../sports/postMetrics";
import { WATER_SPORTS } from "./waterSport";
import { averageKnotsLabel } from "./waterUnits";

jest.mock("expo-file-system");
jest.mock("../account/sessionStore", () => ({ loadSession: jest.fn(() => null) }));

/** 13.52 km in an hour and 21 minutes: 5.4 kn. */
const OUT = { distance_m: 13_520, duration_s: 4860 };

const POST: FeedPost = {
  id: "w1",
  title: "Out from Torbole",
  started_at: "2026-12-03T10:00:00Z",
  published_at: "2026-12-03T12:00:00Z",
  place: "Torbole",
  shape: null,
  word: null,
  style: null,
  route_title: null,
  ...OUT,
  score: null,
  fidelity: null,
  activity: "sailing",
  track_preview: [],
  author: { public_id: "p1", username: "giulia.sails" },
};

function rows(activity: FeedPost["activity"], units: "km" | "mi" = "km"): string[] {
  return summaryRows(shownPost({ ...POST, activity }), units)
    .map((row) => `${row.label}: ${row.value}`)
    .filter((row) => !row.startsWith("Calories"));
}

test("an average speed in knots, none for a way too short", () => {
  expect(averageKnotsLabel(13_520, 4_860_000)).toBe("5.4 kn");
  expect(averageKnotsLabel(60, 30_000)).toBeNull();
  expect(averageKnotsLabel(13_520, 0)).toBeNull();
});

test("the four have a speed, no table of kilometres, no climb", () => {
  for (const sport of WATER_SPORTS) {
    expect(postMetrics(sport)).toEqual({
      distance: true,
      rate: "speed",
      splits: false,
      elevation: false,
      cadence: false,
    });
  }
  // The four are the contract's four: none forgotten in src/sports.
  expect(postMetrics("paddling").elevation).toBe(false);
  expect(postMetrics("cycling").elevation).toBe(true);
  // The paddle and the swim keep their paces.
  expect(postMetrics("paddling").rate).toBe("pace");
  expect(postMetrics("swimming").rate).toBe("pace");
});

test("in «My activities»: knots, and a boat's nautical miles", () => {
  expect(sportPaceLabel("sailing", 13_520, 4_860_000)).toBe("5.4 kn");
  expect(runFacts({ ...OUT, activity: "sailing" })).toBe("7.30 NM · 1:21:00 · 5.4 kn");
  expect(runFacts({ ...OUT, activity: "windsurfing" })).toBe(
    "13.52 km · 1:21:00 · 5.4 kn",
  );
  expect(runFacts({ ...OUT, activity: "kitesurfing" })).toBe(
    "13.52 km · 1:21:00 · 5.4 kn",
  );
});

test("a surf session in km/h, never a pace", () => {
  expect(runFacts({ distance_m: 2_400, duration_s: 3600, activity: "surfing" })).toBe(
    "2.40 km · 1:00:00 · 2.4 km/h",
  );
  // The paddle's is still a paddler's.
  expect(runFacts({ ...OUT, activity: "paddling" })).toContain("/500 m");
});

test("the summary of a post: the same", () => {
  expect(rows("sailing")).toEqual([
    "Distance: 7.30 NM",
    "Time: 1:21:00",
    "Avg speed: 5.4 kn",
  ]);
  // With miles a boat's are still nautical, and the knots are knots.
  expect(rows("sailing", "mi")).toEqual(rows("sailing"));
  expect(rows("kitesurfing")).toEqual([
    "Distance: 13.52 km",
    "Time: 1:21:00",
    "Avg speed: 5.4 kn",
  ]);
  expect(rows("windsurfing", "mi")).toEqual([
    "Distance: 8.40 mi",
    "Time: 1:21:00",
    "Avg speed: 5.4 kn",
  ]);
  expect(rows("surfing")).toEqual([
    "Distance: 13.52 km",
    "Time: 1:21:00",
    "Avg speed: 10.0 km/h",
  ]);
});
