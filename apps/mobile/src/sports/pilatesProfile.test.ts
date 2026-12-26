/**
 * «Pilates» in the app (TASK-676 part B, ADR-0492): its row in «Settings»
 * under «Other», after the yoga, «Soon» until part E, and nothing in a store
 * build; saved as itself without a track, never recorded with the GPS; what
 * Apple Health and Health Connect call it; the energy of the Compendium; off
 * the watch.
 */
import {
  RECORD_ACTIVITIES,
  STRETCH_SESSION_ACTIVITIES,
  TRACKLESS_ACTIVITIES,
} from "@shaperoute/shared-types";

import { READS } from "../api/reads";
import { sportOfActivity } from "../groupRuns/recordDoor";
import { freeRunActivity } from "../navigation/freeSport";
import { PILATES_ON } from "../pilates/pilatesOn";
import { kindOfMuw } from "../readiness/intensity";
import {
  activityOf,
  ALL_SPORTS,
  canChoose,
  isRecordOnly,
  runActivityOf,
  shownSports,
  withoutRouteLabel,
} from "../settings/sport";
import { familyOf } from "../settings/sportFamilies";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { WATCH_SPORTS } from "../watch/watchSports";
import { findProfile, profileOf, SPORT_PROFILES } from "./index";
import { PILATES } from "./pilates";

jest.mock("expo-file-system");

test("it comes last, after the yoga, and cannot be chosen yet", () => {
  expect(ALL_SPORTS.at(-1)).toEqual({
    id: "pilates",
    emoji: "🤸",
    name: "Pilates",
    ready: false,
  });
  expect(ALL_SPORTS.at(-2)?.id).toBe("yoga");
  expect(canChoose("pilates", ALL_SPORTS)).toBe(false);
  expect(isRecordOnly("pilates")).toBe(false);
  expect(familyOf("pilates")).toBe("other");
  // Turned on with its screens, not apart from them (part E).
  expect(PILATES_ON).toBe(false);
});

test("a store build does not show it; Expo Go and `preview` say «Soon»", () => {
  expect(shownSports(ALL_SPORTS, true).map((option) => option.id)).not.toContain(
    "pilates",
  );
  const tried = shownSports(ALL_SPORTS, false).find(
    (option) => option.id === "pilates",
  );
  expect(tried?.ready).toBe(false);
});

test("it is saved as itself, without a track, never recorded with the GPS", () => {
  expect(runActivityOf("pilates")).toBe("pilates");
  expect(TRACKLESS_ACTIVITIES).toContain("pilates");
  expect(RECORD_ACTIVITIES).not.toContain("pilates");
  expect(STRETCH_SESSION_ACTIVITIES).toContain("pilates");
  // «Draw» asks a run's route for a sport the engine does not plan; never
  // shown for it.
  expect(activityOf("pilates")).toBe("running");
  expect(withoutRouteLabel("pilates")).toBe("Start");
  expect(freeRunActivity("pilates")).toBeUndefined();
  expect(sportOfActivity("pilates")).toBeNull();
});

test("the app says it reads it, so a session of another phone is shown", () => {
  expect(READS.indexOf("pilates")).toBe(READS.indexOf("yoga") + 1);
  expect(READS.indexOf("trackless")).toBe(READS.indexOf("pilates") + 1);
  expect(findProfile("pilates")).toBe(PILATES);
  expect(SPORT_PROFILES.at(-1)).toBe(PILATES);
  expect(SPORT_ICONS.pilates).toBeDefined();
  expect(SPORT_ICONS.pilates).not.toBe(SPORT_ICONS.yoga);
});

test("Apple Health and Health Connect take it as pilates, with no distance", () => {
  const pilates = profileOf("pilates");
  // HKWorkoutActivityType.pilates, EXERCISE_TYPE_PILATES.
  expect(pilates.appleWorkout).toBe(66);
  expect(pilates.healthConnect).toBe(48);
  expect(pilates.appleDistance).toBeUndefined();
});

test("its energy is the Compendium's «Pilates, general», and it is a calm sport", () => {
  expect(profileOf("pilates").energy).toEqual({
    kind: "met",
    bands: [{ belowKmh: Infinity, met: 2.8 }],
  });
  expect(kindOfMuw("pilates")).toBe("calm");
});

test("it is done indoors and stays off the watch", () => {
  expect(WATCH_SPORTS.find((sport) => sport.activity === "pilates")).toEqual({
    activity: "pilates",
    name: "Pilates",
    emoji: "🤸",
    appleWorkout: 66,
    pace: "km",
    onWater: false,
    guided: false,
    gps: false,
    onWatch: false,
    speed: null,
    nauticalMiles: false,
    waves: false,
  });
});
