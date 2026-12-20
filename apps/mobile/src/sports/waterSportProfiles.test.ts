/**
 * «Sailing», «Windsurf», «Kitesurf» and «Surf» in the app (TASK-533 part B,
 * ADR-0428): their rows in «Settings» under «On the water», «Soon» until
 * the four are turned on together; recorded without a shape, saved as
 * themselves; what Apple Health and Health Connect call them; the energy of
 * the Compendium; off the watch until a build knows them.
 */
import { RECORD_ACTIVITIES, type RunActivity } from "@shaperoute/shared-types";

import type { BodyProfile } from "../body/bodyProfile";
import { activeKcal } from "../body/energy";
import { freeRunActivity } from "../navigation/freeSport";
import { withoutRouteIcon } from "../screens/RunNoRouteButton";
import {
  activityOf,
  ALL_SPORTS,
  canChoose,
  isRecordOnly,
  runActivityOf,
  shownSports,
  type Sport,
  withoutRouteLabel,
} from "../settings/sport";
import { familyOf, groupSports } from "../settings/sportFamilies";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { WATCH_SPORTS } from "../watch/watchSports";
import { findProfile, profileOf, SPORT_PROFILES } from "./index";

jest.mock("expo-file-system");

const WATER: readonly {
  id: Sport;
  activity: RunActivity;
  name: string;
  emoji: string;
  appleWorkout: number;
  healthConnect: number;
  met: number;
}[] = [
  {
    id: "sail",
    activity: "sailing",
    name: "Sailing",
    emoji: "⛵",
    appleWorkout: 38,
    healthConnect: 58,
    met: 3.0,
  },
  {
    id: "windsurf",
    activity: "windsurfing",
    name: "Windsurf",
    emoji: "🌬️",
    appleWorkout: 45,
    healthConnect: 72,
    met: 5.0,
  },
  {
    id: "kitesurf",
    activity: "kitesurfing",
    name: "Kitesurf",
    emoji: "🪁",
    appleWorkout: 45,
    healthConnect: 72,
    met: 5.0,
  },
  {
    id: "surf",
    activity: "surfing",
    name: "Surf",
    emoji: "🏄",
    appleWorkout: 45,
    healthConnect: 72,
    met: 3.0,
  },
];

test("the four come after the swim, on together, recorded without a shape", () => {
  const swim = ALL_SPORTS.findIndex((option) => option.id === "swim");
  expect(ALL_SPORTS.slice(swim + 1, swim + 5)).toEqual(
    WATER.map(({ id, emoji, name }) => ({
      id,
      emoji,
      name,
      ready: true,
      recordOnly: true,
    })),
  );
  for (const { id } of WATER) {
    expect(canChoose(id, ALL_SPORTS)).toBe(true);
    expect(isRecordOnly(id)).toBe(true);
  }
});

test("a store build has them, the four together, after the swim (part B3)", () => {
  const store = shownSports(ALL_SPORTS, true).map((option) => option.id);
  const swim = store.indexOf("swim");
  expect(store.slice(swim + 1, swim + 5)).toEqual(WATER.map(({ id }) => id));
  // Expo Go and `preview` the same: none «Soon».
  for (const { id } of WATER) {
    expect(
      shownSports(ALL_SPORTS, false).find((option) => option.id === id)?.ready,
    ).toBe(true);
  }
});

test("they are «On the water», after the paddle and the swim", () => {
  for (const { id } of WATER) {
    expect(familyOf(id)).toBe("water");
  }
  const water = groupSports(ALL_SPORTS).find((group) => group.family === "water");
  expect(water?.title).toBe("On the water");
  expect(water?.sports.map((option) => option.id)).toEqual([
    "paddle",
    "swim",
    "sail",
    "windsurf",
    "kitesurf",
    "surf",
  ]);
});

test("each is saved as itself and never asked to the route engine", () => {
  for (const { id, activity } of WATER) {
    expect(runActivityOf(id)).toBe(activity);
    expect(RECORD_ACTIVITIES).toContain(activity);
    // «Draw» asks a run's route for a sport the engine does not plan; it
    // never does for these: only «Record your outing» is offered.
    expect(activityOf(id)).toBe("running");
    expect(withoutRouteLabel(id)).toBe("Record your outing");
    expect(withoutRouteIcon(id)).toBe(activity);
  }
});

test("the profiles come after mountaineering, before the field sports, in the contract's order", () => {
  const order = SPORT_PROFILES.map((profile) => profile.activity);
  const first = order.indexOf("sailing");
  expect(order[first - 1]).toBe("alpinism");
  expect(order.slice(first, first + 4)).toEqual(WATER.map((sport) => sport.activity));
  // The six field sports (TASK-552) come after them, then the gym.
  expect(order[first + 4]).toBe("football");
});

test("each says its name, its sign and what Health calls it", () => {
  for (const sport of WATER) {
    const profile = profileOf(sport.activity);
    expect(profile).toMatchObject({
      name: sport.name,
      emoji: sport.emoji,
      onWater: true,
      appleWorkout: sport.appleWorkout,
      healthConnect: sport.healthConnect,
    });
    // Recorded only: nothing of «Draw».
    expect(profile.drawKm).toBeUndefined();
    expect(profile.pace).toBeUndefined();
    expect(findProfile(sport.activity)).toBe(profile);
    expect(SPORT_ICONS[sport.activity]).toBeDefined();
  }
  const signs = WATER.map((sport) => JSON.stringify(SPORT_ICONS[sport.activity]));
  expect(new Set(signs).size).toBe(4);
  expect(new Set(WATER.map((sport) => sport.emoji)).size).toBe(4);
});

test("on the run's card their numbers are speeds, never a pace", () => {
  for (const { activity } of WATER) {
    expect(freeRunActivity(activity)).toBe("cycling");
  }
});

test("their energy is the Compendium's, whatever the speed", () => {
  const body: BodyProfile = {
    sex: null,
    weightKg: 70,
    heightCm: null,
    birthYear: null,
  };
  for (const { activity, met } of WATER) {
    expect(profileOf(activity).energy).toEqual({
      kind: "met",
      bands: [{ belowKmh: Infinity, met }],
    });
    // An hour at 70 kg, one MET of rest left out: 3.5 ml of oxygen a
    // kilogram and minute for each MET, 5 kcal a litre.
    const hour = (metres: number) =>
      activeKcal({ activity, metres, seconds: 3600, climbM: null }, body, 2026);
    const kcal = Math.round((((met - 1) * 3.5 * 70 * 60) / 1000) * 5);
    expect(hour(5_000)).toBe(kcal);
    expect(hour(40_000)).toBe(kcal);
  }
});

test("the watch offers them, recorded with its GPS (TASK-533 part F2)", () => {
  for (const { activity } of WATER) {
    const watch = WATCH_SPORTS.find((sport) => sport.activity === activity);
    expect(watch).toMatchObject({
      onWatch: true,
      gps: true,
      guided: false,
      onWater: true,
      pace: "km",
    });
  }
});
