/**
 * The e-bike in the app (TASK-605 parts A1 and A2, ADR-0471): a profile of
 * its own, «Soon» in «Settings» until it is on. «E-bike» ⚡ in every
 * language, 10–30 km drawn as a ride, a ride's bests of its own, a ride for
 * Apple Health and Health Connect, not on the watch yet.
 */
import { CYCLING_BEST_DISTANCES, DISTANCE_LIMITS_M } from "@shaperoute/shared-types";

import type { BodyProfile } from "../body/bodyProfile";
import { activeKcal, type Effort } from "../body/energy";
import { SEARCH_ACTIVITIES } from "../search/searchFilters";
import { NETWORKS } from "../engine/zones";
import { sameSport } from "../groupShapes/ActivityChoice";
import { IT } from "../i18n/it";
import {
  activityOf,
  activityOffered,
  ALL_SPORTS,
  canChoose,
  runActivityOf,
  withoutRouteLabel,
} from "../settings/sport";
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

test("«E-bike» is «Soon» in «Settings», after «Gravel», not on the watch", () => {
  const ids = ALL_SPORTS.map((option) => option.id);
  expect(ids.slice(ids.indexOf("gravel"), ids.indexOf("gravel") + 3)).toEqual([
    "gravel",
    "ebike",
    "mtb",
  ]);
  expect(ALL_SPORTS.find((option) => option.id === "ebike")).toEqual({
    id: "ebike",
    emoji: "⚡",
    name: "E-bike",
    ready: false,
  });
  expect(canChoose("ebike", ALL_SPORTS)).toBe(false);
  // Asked, and saved, as itself; out as a ride.
  expect(activityOf("ebike")).toBe("e_biking");
  expect(runActivityOf("ebike")).toBe("e_biking");
  expect(withoutRouteLabel("ebike")).toBe("Ride without a route");
  // Not offered to search nor in the form to publish until it is ready.
  expect(activityOffered("e_biking")).toBe(false);
  const ready = ALL_SPORTS.map((option) =>
    option.id === "ebike" ? { ...option, ready: true } : option,
  );
  expect(activityOffered("e_biking", ready)).toBe(true);
  expect(SEARCH_ACTIVITIES).not.toContain("e_biking");
  const watch = WATCH_SPORTS.find((sport) => sport.activity === "e_biking");
  expect(watch?.onWatch).toBe(false);
});

test("its name stays off the site until it is on: a fixed «E-bike», in the tables", () => {
  // The site names every sport whose name is `tLater` (site/tests): the
  // user's «Sì, all'accensione» (2026-12-17).
  expect(profileOf("e_biking").name).toBe("E-bike");
  expect(IT["E-bike"]).toBe("E-bike");
});

test("the phone draws it on the bike's zones, and a group counts it a ride", () => {
  expect(NETWORKS.e_biking).toBe("bike");
  expect(sameSport("cycling", "e_biking")).toBe(true);
  expect(sameSport("e_biking", "running")).toBe(false);
});

test("it has a sign of its own", () => {
  expect(SPORT_ICONS.e_biking).toBeDefined();
  expect(SPORT_ICONS.e_biking).not.toBe(SPORT_ICONS.cycling);
});
