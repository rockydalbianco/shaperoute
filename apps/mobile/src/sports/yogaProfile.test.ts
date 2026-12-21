/**
 * «Yoga» in the app (TASK-531 part B2, ADR-0426): its row in «Settings»
 * under «Other», after the stretching, «Soon» until its pages are there;
 * saved as itself without a track, never recorded with the GPS; what Apple
 * Health and Health Connect call it; the energy of the Compendium; off the
 * watch.
 */
import {
  RECORD_ACTIVITIES,
  STRETCH_SESSION_ACTIVITIES,
  TRACKLESS_ACTIVITIES,
} from "@shaperoute/shared-types";

import { READS } from "../api/reads";
import { sportOfActivity } from "../groupRuns/recordDoor";
import { freeRunActivity } from "../navigation/freeSport";
import { withoutRouteIcon } from "../screens/RunNoRouteButton";
import {
  activityOf,
  ALL_SPORTS,
  canChoose,
  isRecordOnly,
  runActivityOf,
  shownSports,
  withoutRouteLabel,
} from "../settings/sport";
import { familyOf, groupSports } from "../settings/sportFamilies";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { WATCH_SPORTS } from "../watch/watchSports";
import { findProfile, profileOf, SPORT_PROFILES } from "./index";
import { YOGA } from "./yoga";

jest.mock("expo-file-system");

test("it comes last, after the stretching, on (part B4)", () => {
  expect(ALL_SPORTS.at(-1)).toEqual({
    id: "yoga",
    emoji: "🪷",
    name: "Yoga",
    ready: true,
  });
  expect(ALL_SPORTS.at(-2)?.id).toBe("stretch");
  expect(canChoose("yoga", ALL_SPORTS)).toBe(true);
  expect(isRecordOnly("yoga")).toBe(false);
});

test("a store build shows it, ready, as Expo Go and `preview` do", () => {
  expect(shownSports(ALL_SPORTS, true).map((option) => option.id)).toContain("yoga");
  const tried = shownSports(ALL_SPORTS, false).find((option) => option.id === "yoga");
  expect(tried?.ready).toBe(true);
});

test("it is under «Other», the fourth there", () => {
  expect(familyOf("yoga")).toBe("other");
  const other = groupSports(ALL_SPORTS).find((group) => group.family === "other");
  expect(other?.sports.map((option) => option.id)).toEqual([
    "gym",
    "paragliding",
    "stretch",
    "yoga",
  ]);
});

test("it is saved as itself, without a track, never recorded with the GPS", () => {
  expect(runActivityOf("yoga")).toBe("yoga");
  expect(TRACKLESS_ACTIVITIES).toContain("yoga");
  expect(RECORD_ACTIVITIES).not.toContain("yoga");
  // A session of the stretching's engine, saved as another activity.
  expect(STRETCH_SESSION_ACTIVITIES).toContain("yoga");
  // «Draw» asks a run's route for a sport the engine does not plan; never
  // shown for it: its own pages start a practice.
  expect(activityOf("yoga")).toBe("running");
  expect(withoutRouteLabel("yoga")).toBe("Start");
  expect(withoutRouteIcon("yoga")).toBe("yoga");
  expect(freeRunActivity("yoga")).toBeUndefined();
  // No recording from an outing of a group either.
  expect(sportOfActivity("yoga")).toBeNull();
});

test("the app says it reads it, so a session of another phone is shown", () => {
  expect(READS).toContain("yoga");
  expect(READS.indexOf("yoga")).toBe(READS.indexOf("stretching") + 1);
  expect(READS.indexOf("trackless")).toBe(READS.indexOf("yoga") + 1);
  expect(findProfile("yoga")).toBe(YOGA);
  expect(SPORT_PROFILES.at(-1)).toBe(YOGA);
  expect(SPORT_ICONS.yoga).toBeDefined();
  expect(SPORT_ICONS.yoga).not.toBe(SPORT_ICONS.stretching);
});

test("Apple Health and Health Connect take it as yoga, with no distance", () => {
  const yoga = profileOf("yoga");
  // HKWorkoutActivityType.yoga, EXERCISE_TYPE_YOGA.
  expect(yoga.appleWorkout).toBe(57);
  expect(yoga.healthConnect).toBe(83);
  expect(yoga.appleDistance).toBeUndefined();
  // Not the stretching's `.flexibility` and EXERCISE_TYPE_STRETCHING.
  expect(yoga.appleWorkout).not.toBe(profileOf("stretching").appleWorkout);
  expect(yoga.healthConnect).not.toBe(profileOf("stretching").healthConnect);
});

test("its energy is the Compendium's Hatha yoga, a little over a light stretch", () => {
  expect(profileOf("yoga").energy).toEqual({
    kind: "met",
    bands: [{ belowKmh: Infinity, met: 2.5 }],
  });
  expect(profileOf("stretching").energy).toEqual({
    kind: "met",
    bands: [{ belowKmh: Infinity, met: 2.3 }],
  });
});

test("it is done indoors and stays off the watch", () => {
  const watch = WATCH_SPORTS.find((sport) => sport.activity === "yoga");
  expect(watch).toEqual({
    activity: "yoga",
    name: "Yoga",
    emoji: "🪷",
    appleWorkout: 57,
    pace: "km",
    onWater: false,
    guided: false,
    gps: false,
    onWatch: false,
    // Not on the water (TASK-533 part F): a pace, no waves.
    speed: null,
    nauticalMiles: false,
    waves: false,
  });
});
