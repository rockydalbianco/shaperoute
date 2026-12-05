import type { GymPlanRun } from "@shaperoute/shared-types";

import { saveUnitsChoice } from "../units/units";
import { growthLine } from "./RunDayEditor";

// A run day of the guide with miles in «Settings» (TASK-560 part A): how
// the run grows over the weeks reads in mi, to a tenth; the plan keeps its
// metres and its half kilometre a week.

afterEach(() => {
  saveUnitsChoice("phone");
});

const EASY: GymPlanRun = { kind: "easy", distance_m: 7500 };

test("the weeks of a run in km, as before", () => {
  saveUnitsChoice("km");
  expect(growthLine(EASY, "load", 4)).toBe(
    "7.5 km · 8.5 km · 9 km; week 4: 6 km to recover",
  );
});

test("the weeks of a run in mi, to a tenth", () => {
  saveUnitsChoice("mi");
  expect(growthLine(EASY, "load", 4)).toBe(
    "4.7 mi · 5.3 mi · 5.6 mi; week 4: 3.7 mi to recover",
  );
});

test("intervals stay in metres with miles", () => {
  saveUnitsChoice("mi");
  const reps: GymPlanRun = { kind: "intervals", reps: 6, rep_m: 400 };
  expect(growthLine(reps, "same", 4)).toBe("The same every week.");
  expect(growthLine(reps, "load", 2)).toMatch(/× 400 m/);
});
