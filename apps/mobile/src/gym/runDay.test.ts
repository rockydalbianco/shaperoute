import type { GymPlanRun } from "@shaperoute/shared-types";

import { saveLanguageChoice } from "../i18n/language";
import { saveUnitsChoice } from "../units/units";
import { runAmount, runDistanceText, runTitle } from "./runDay";

// A plan's runs in the units of «Settings» (TASK-560 part A): km or mi on
// the screen only; the run keeps its metres, the reps of intervals stay in
// metres, as on a track.

afterEach(() => {
  saveUnitsChoice("phone");
  saveLanguageChoice("phone");
});

const EASY: GymPlanRun = { kind: "easy", distance_m: 5500 };

test("a run's distance in km as before, in mi to a tenth", () => {
  expect(runDistanceText(5500, "km")).toBe("5.5 km");
  expect(runDistanceText(500, "km")).toBe("0.5 km");
  expect(runDistanceText(12_000, "km")).toBe("12 km");
  expect(runDistanceText(5500, "mi")).toBe("3.4 mi");
  expect(runDistanceText(12_000, "mi")).toBe("7.5 mi");
  // A stepper's round miles read round: 8 mi is 12 875 m.
  expect(runDistanceText(12_875, "mi")).toBe("8 mi");
  expect(runDistanceText(805, "mi")).toBe("0.5 mi");
});

test("how much and the title follow «Settings»", () => {
  expect(runAmount(EASY, "km")).toBe("5.5 km");
  expect(runAmount(EASY, "mi")).toBe("3.4 mi");
  expect(runTitle(EASY, "mi")).toBe("Easy run · 3.4 mi");
  saveUnitsChoice("mi");
  expect(runTitle(EASY)).toBe("Easy run · 3.4 mi");
  saveUnitsChoice("km");
  expect(runTitle(EASY)).toBe("Easy run · 5.5 km");
});

test("times and intervals are the same with both units", () => {
  const timed: GymPlanRun = { kind: "long", duration_s: 3600 };
  const reps: GymPlanRun = { kind: "intervals", reps: 6, rep_m: 400 };
  expect(runAmount(timed, "mi")).toBe("60 min");
  expect(runAmount(reps, "mi")).toBe("6 × 400 m");
  expect(runAmount(reps, "km")).toBe("6 × 400 m");
});

test("the comma where the app's language writes one", () => {
  saveLanguageChoice("it");
  expect(runAmount(EASY, "mi")).toBe("3,4 mi");
  expect(runAmount(EASY, "km")).toBe("5,5 km");
});
