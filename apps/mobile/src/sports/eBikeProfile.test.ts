/**
 * The e-bike in the app (TASK-605 part A1, ADR-0471): a profile of its own,
 * hidden until part A2 gives it its row in «Settings». «E-bike» ⚡ in every
 * language, 10–30 km drawn as a ride, a ride's bests of its own, a ride for
 * Apple Health and Health Connect, not on the watch yet.
 */
import { CYCLING_BEST_DISTANCES, DISTANCE_LIMITS_M } from "@shaperoute/shared-types";

import type { BodyProfile } from "../body/bodyProfile";
import { activeKcal, type Effort } from "../body/energy";
import { SEARCH_ACTIVITIES } from "../search/searchFilters";
import { activityOffered, ALL_SPORTS } from "../settings/sport";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { WATCH_SPORTS } from "../watch/watchSports";
import { profileOf, SPORT_PROFILES } from "./index";

const MAN: BodyProfile = { sex: "male", weightKg: 80, heightCm: 180, birthYear: 1990 };

test("«E-bike» ⚡ comes after the gravel ride, 10–30 km, a ride's", () => {
  const index = SPORT_PROFILES.findIndex((sport) => sport.activity === "e_biking");
  expect(SPORT_PROFILES[index - 1]?.activity).toBe("gravel_biking");
  const eBike = profileOf("e_biking");
  expect(eBike.name).toBe("E-bike");
  expect(eBike.emoji).toBe("⚡");
  expect(eBike.drawKm).toEqual([10, 30]);
  expect(DISTANCE_LIMITS_M.e_biking).toEqual(DISTANCE_LIMITS_M.cycling);
  expect(eBike.rides).toBe(true);
  expect(eBike.freeRunAs).toBe("e_biking");
  expect(eBike.partsBetween).toEqual(profileOf("cycling").partsBetween);
  expect(eBike.lettersBetween).toEqual(profileOf("cycling").lettersBetween);
});

test("its bests are a ride's distances, its own", () => {
  expect(profileOf("e_biking").bests).toEqual({
    distances: CYCLING_BEST_DISTANCES,
    named: "km",
  });
});

test("Apple Health and Health Connect keep it as a ride", () => {
  const eBike = profileOf("e_biking");
  const ride = profileOf("cycling");
  expect(eBike.appleWorkout).toBe(ride.appleWorkout);
  expect(eBike.appleDistance).toBe(ride.appleDistance);
  expect(eBike.healthConnect).toBe(ride.healthConnect);
});

test("its energy is the Compendium's e-bike, 6.8 at any speed", () => {
  expect(profileOf("e_biking").energy).toEqual({
    kind: "met",
    bands: [{ belowKmh: Infinity, met: 6.8 }],
  });
  const hour: Effort = {
    activity: "e_biking",
    seconds: 3_600,
    metres: 25_000,
    climbM: null,
  };
  const slow: Effort = { ...hour, metres: 12_000 };
  // The motor gives the speed: the same calories at any speed.
  expect(activeKcal(hour, MAN, 2026)).toBe(activeKcal(slow, MAN, 2026));
  expect(activeKcal(hour, MAN, 2026)).toBeGreaterThan(0);
});

test("it is hidden: no row in «Settings» until part A2, not on the watch", () => {
  expect(ALL_SPORTS.map((option) => option.id)).not.toContain("ebike");
  expect(ALL_SPORTS.map((option) => option.id)).not.toContain("e_biking");
  // Not offered to search nor in the form to publish, as no row has it.
  expect(activityOffered("e_biking")).toBe(false);
  expect(SEARCH_ACTIVITIES).not.toContain("e_biking");
  expect(activityOffered("gravel_biking")).toBe(true);
  const watch = WATCH_SPORTS.find((sport) => sport.activity === "e_biking");
  expect(watch?.onWatch).toBe(false);
});

test("it has a sign of its own", () => {
  expect(SPORT_ICONS.e_biking).toBeDefined();
  expect(SPORT_ICONS.e_biking).not.toBe(SPORT_ICONS.cycling);
});
