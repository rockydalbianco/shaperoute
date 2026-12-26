/**
 * «Ice hockey» in the app (TASK-692 part A, ADR-0505): its row under «On the
 * field», «Soon» until part F and nothing in a store build; saved as itself
 * without a track, never recorded with the GPS; what Apple Health and Health
 * Connect call it, without a distance; no energy worked out; off the watch.
 */
import { RECORD_ACTIVITIES, TRACKLESS_ACTIVITIES } from "@shaperoute/shared-types";

import { sportOfActivity } from "../groupRuns/recordDoor";
import { freeRunActivity } from "../navigation/freeSport";
import { ALL_SPORTS, canChoose, runActivityOf, shownSports } from "../settings/sport";
import { familyOf } from "../settings/sportFamilies";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { WATCH_SPORTS } from "../watch/watchSports";
import { ICE_HOCKEY } from "./ice_hockey";
import { findProfile } from "./index";

jest.mock("expo-file-system");

test("it is among the sports on the field, and cannot be chosen yet", () => {
  expect(ALL_SPORTS.find((sport) => sport.id === "ice_hockey")).toMatchObject({
    emoji: "🏒",
    name: "Ice hockey",
    ready: false,
  });
  expect(canChoose("ice_hockey", ALL_SPORTS)).toBe(false);
  expect(familyOf("ice_hockey")).toBe(familyOf("basketball"));
});

test("a store build does not show it; Expo Go and `preview` say «Soon»", () => {
  const ids = (store: boolean) => shownSports(ALL_SPORTS, store).map((one) => one.id);
  expect(ids(true)).not.toContain("ice_hockey");
  const tried = shownSports(ALL_SPORTS, false).find((one) => one.id === "ice_hockey");
  expect(tried?.ready).toBe(false);
});

test("it is saved as itself, without a track, never recorded with the GPS", () => {
  expect(runActivityOf("ice_hockey")).toBe("ice_hockey");
  expect(TRACKLESS_ACTIVITIES).toContain("ice_hockey");
  expect(RECORD_ACTIVITIES).not.toContain("ice_hockey");
  expect(freeRunActivity("ice_hockey")).toBeUndefined();
  expect(sportOfActivity("ice_hockey")).toBeNull();
});

test("Apple Health and Health Connect take it as hockey, with no distance", () => {
  expect(findProfile("ice_hockey")).toBe(ICE_HOCKEY);
  // HKWorkoutActivityType.hockey, EXERCISE_TYPE_ICE_HOCKEY.
  expect(ICE_HOCKEY.appleWorkout).toBe(25);
  expect(ICE_HOCKEY.healthConnect).toBe(38);
  expect(ICE_HOCKEY.appleDistance).toBeUndefined();
  // Most of a match is spent on the bench: only the watch knows its calories.
  expect(ICE_HOCKEY.energy).toBeUndefined();
});

test("it has its own sign and stays off the watch", () => {
  expect(SPORT_ICONS.ice_hockey).toBeDefined();
  expect(SPORT_ICONS.ice_hockey).not.toBe(SPORT_ICONS.basketball);
  expect(WATCH_SPORTS.find((sport) => sport.activity === "ice_hockey")).toMatchObject({
    appleWorkout: 25,
    gps: false,
    onWatch: false,
  });
});
