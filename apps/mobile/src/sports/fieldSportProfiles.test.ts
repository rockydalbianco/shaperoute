/**
 * «Football», «Five-a-side», «Basketball», «Golf», «Tennis» and «Padel» in
 * the app (TASK-552 part B1, ADR-0436): their rows in «Settings» under «On
 * the field», «Soon» until the six are turned on together; recorded without
 * a shape, saved as themselves; what Apple Health and Health Connect call
 * them; the energy of the Compendium; off the watch until a build knows
 * them.
 */
import { RECORD_ACTIVITIES, type RunActivity } from "@shaperoute/shared-types";

import type { BodyProfile } from "../body/bodyProfile";
import { activeKcal } from "../body/energy";
import { t } from "../i18n";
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
import { watchStrings } from "../watch/watchTexts";
import { findProfile, profileOf, SPORT_PROFILES } from "./index";

jest.mock("expo-file-system");

const FIELD: readonly {
  id: Sport;
  activity: RunActivity;
  name: string;
  shown: string;
  emoji: string;
  appleWorkout: number;
  healthConnect: number;
  met: number;
  start: string;
}[] = [
  {
    id: "football",
    activity: "football",
    // «Football» alone is the ball of the shapes («Pallone», TASK-516).
    name: "Football@@sport",
    shown: "Football",
    emoji: "⚽",
    appleWorkout: 41,
    healthConnect: 64,
    met: 7.0,
    start: "Record your match",
  },
  {
    id: "futsal",
    activity: "futsal",
    name: "Five-a-side",
    shown: "Five-a-side",
    emoji: "⚽",
    appleWorkout: 41,
    healthConnect: 64,
    met: 7.0,
    start: "Record your match",
  },
  {
    id: "basketball",
    activity: "basketball",
    name: "Basketball",
    shown: "Basketball",
    emoji: "🏀",
    appleWorkout: 6,
    healthConnect: 5,
    met: 6.5,
    start: "Record your match",
  },
  {
    id: "golf",
    activity: "golf",
    name: "Golf",
    shown: "Golf",
    emoji: "⛳",
    appleWorkout: 21,
    healthConnect: 32,
    met: 4.8,
    start: "Record your round",
  },
  {
    id: "tennis",
    activity: "tennis",
    name: "Tennis",
    shown: "Tennis",
    emoji: "🎾",
    appleWorkout: 48,
    healthConnect: 76,
    met: 7.3,
    start: "Record your match",
  },
  {
    id: "padel",
    activity: "padel",
    name: "Padel",
    shown: "Padel",
    emoji: "🎾",
    appleWorkout: 48,
    healthConnect: 76,
    met: 6.0,
    start: "Record your match",
  },
];

test("the six come after the surf, recorded without a shape; golf «Soon»", () => {
  const surf = ALL_SPORTS.findIndex((option) => option.id === "surf");
  expect(ALL_SPORTS.slice(surf + 1, surf + 7)).toEqual(
    FIELD.map(({ id, emoji, name }) => ({
      id,
      emoji,
      name,
      // On since part K (the user's «Accendi senza il golf», 2026-12-17).
      ready: id !== "golf",
      recordOnly: true,
    })),
  );
  for (const { id } of FIELD) {
    expect(canChoose(id, ALL_SPORTS)).toBe(id !== "golf");
    expect(isRecordOnly(id)).toBe(true);
  }
});

test("a store build has five of them since part K; golf waits, «Soon» in a try-out", () => {
  const store = shownSports(ALL_SPORTS, true).map((option) => option.id);
  const tried = shownSports(ALL_SPORTS, false);
  for (const { id } of FIELD) {
    if (id === "golf") {
      expect(store).not.toContain(id);
      expect(tried.find((option) => option.id === id)?.ready).toBe(false);
    } else {
      expect(store).toContain(id);
      expect(tried.find((option) => option.id === id)?.ready).toBe(true);
    }
  }
});

test("they are «On the field», a family of their own after the water", () => {
  for (const { id } of FIELD) {
    expect(familyOf(id)).toBe("field");
  }
  const groups = groupSports(ALL_SPORTS);
  const families = groups.map((group) => group.family);
  expect(families.indexOf("field")).toBe(families.indexOf("water") + 1);
  const field = groups.find((group) => group.family === "field");
  expect(field?.title).toBe("On the field");
  expect(field?.sports.map((option) => option.id)).toEqual(FIELD.map(({ id }) => id));
});

test("each is saved as itself and never asked to the route engine", () => {
  for (const { id, activity, start } of FIELD) {
    expect(runActivityOf(id)).toBe(activity);
    expect(RECORD_ACTIVITIES).toContain(activity);
    // «Draw» asks a run's route for a sport the engine does not plan; it
    // never does for these: only «Record your match» or «… round».
    expect(activityOf(id)).toBe("running");
    expect(withoutRouteLabel(id)).toBe(start);
    expect(withoutRouteIcon(id)).toBe(activity);
  }
});

test("the profiles come after the water sports, before the gym, in the contract's order", () => {
  const order = SPORT_PROFILES.map((profile) => profile.activity);
  const first = order.indexOf("football");
  expect(order[first - 1]).toBe("surfing");
  expect(order.slice(first, first + 6)).toEqual(FIELD.map((sport) => sport.activity));
  expect(order[first + 6]).toBe("gym");
});

test("each says its name, its sign and what Health calls it", () => {
  for (const sport of FIELD) {
    const profile = profileOf(sport.activity);
    expect(profile).toMatchObject({
      name: sport.name,
      emoji: sport.emoji,
      appleWorkout: sport.appleWorkout,
      healthConnect: sport.healthConnect,
    });
    expect(t(profile.name)).toBe(sport.shown);
    // Recorded only: nothing of «Draw», nothing of the water.
    expect(profile.drawKm).toBeUndefined();
    expect(profile.pace).toBeUndefined();
    expect(profile.onWater).toBeUndefined();
    expect(findProfile(sport.activity)).toBe(profile);
    expect(SPORT_ICONS[sport.activity]).toBeDefined();
  }
  const signs = FIELD.map((sport) => JSON.stringify(SPORT_ICONS[sport.activity]));
  expect(new Set(signs).size).toBe(6);
});

test("on the run's card a match is a run's numbers, a round of golf a walk's", () => {
  for (const { activity } of FIELD) {
    expect(freeRunActivity(activity)).toBe(activity === "golf" ? "walking" : undefined);
  }
});

test("their energy is the Compendium's, whatever the speed", () => {
  const body: BodyProfile = {
    sex: null,
    weightKg: 70,
    heightCm: null,
    birthYear: null,
  };
  for (const { activity, met } of FIELD) {
    expect(profileOf(activity).energy).toEqual({
      kind: "met",
      bands: [{ belowKmh: Infinity, met }],
    });
    // An hour at 70 kg, one MET of rest left out: 3.5 ml of oxygen a
    // kilogram and minute for each MET, 5 kcal a litre.
    const hour = (metres: number) =>
      activeKcal({ activity, metres, seconds: 3600, climbM: null }, body, 2026);
    const kcal = Math.round((((met - 1) * 3.5 * 70 * 60) / 1000) * 5);
    expect(hour(3_000)).toBe(kcal);
    expect(hour(10_000)).toBe(kcal);
  }
});

test("the watch offers them since part F6, golf not yet", () => {
  for (const { activity } of FIELD) {
    const watch = WATCH_SPORTS.find((sport) => sport.activity === activity);
    expect(watch).toMatchObject({
      onWatch: activity !== "golf",
      gps: true,
      guided: false,
      onWater: false,
      pace: "km",
    });
  }
  // In English the watch says «Football», not its key.
  expect(watchStrings("en")).toContain('"Football@@sport" = "Football";');
  expect(watchStrings("it")).toContain('"Football@@sport" = "Calcio";');
});
