/**
 * An e-bike ride counts as a ride toward a bike target (TASK-605 part A2b,
 * ADR-0471, the user's «Sì, conta», 2026-12-17): where one is in a bike, a
 * gravel or an MTB target. Never toward one on foot or on the water.
 */
import { ACTIVITIES_OF, longestOf, type SavedOuting } from "./outingHistory";

const NOW = new Date("2026-12-17T12:00:00Z");

function ride(activity: string, distance_m: number, day: string): SavedOuting {
  return { activity, distance_m, started_at: `2026-12-${day}T08:00:00Z` };
}

test("the e-bike is one of the bikes of each bike target, and only of those", () => {
  for (const sport of ["bike", "gravel", "mtb"] as const) {
    expect(ACTIVITIES_OF[sport]).toContain("e_biking");
  }
  for (const sport of ["run", "walk", "hike", "swim", "paddle"] as const) {
    expect(ACTIVITIES_OF[sport]).not.toContain("e_biking");
  }
});

test("the longest ride of the month may be an e-bike ride", () => {
  const outings = [ride("cycling", 40_000, "10"), ride("e_biking", 55_000, "12")];
  expect(longestOf(outings, "bike", NOW)).toEqual({
    metres: 55_000,
    started_at: "2026-12-12T08:00:00Z",
  });
  // Without e-bike rides, as before.
  expect(longestOf(outings.slice(0, 1), "bike", NOW)?.metres).toBe(40_000);
  expect(longestOf(outings, "walk", NOW)).toBeNull();
});
