import type { RouteRequest } from "@shaperoute/shared-types";

import type { PlanDay } from "./drawShapeDoor";
import { PLAN_DAY_MOST, planDayProblem } from "./planDayProblem";
import type { ProblemText } from "./problems";
import type { RouteProblem } from "./useRouteRequest";

// TASK-600 (ADR-0466), the user's «Sì, così» of 2026-12-08: the shape of a
// plan's run that does not fit the roads offers «Try the circle», then
// «Record freely»; never a distance more than a tenth over the day's.

let mockShapesOn = false;
jest.mock("../gym/shapePlansOn", () => ({
  get SHAPE_PLANS_ON() {
    return mockShapesOn;
  },
}));

afterEach(() => {
  mockShapesOn = false;
});

const HEART_DAY: PlanDay = {
  shape: { kind: "shape", shape: "heart" },
  metres: 4000,
  on: "2026-12-08",
};
const HEART: RouteRequest = {
  start: [46.0671, 11.1214],
  shape: "heart",
  distance_m: 4000,
  activity: "running",
};
const NOT_DRAWABLE: RouteProblem = {
  kind: "api_error",
  code: "shape_not_drawable",
  message: "no",
  suggested_distance_m: 7000,
};
const TRY_7: ProblemText = { text: "Try 7 km instead.", tryDistanceM: 7000 };

test("with the switch off, the words are as they always were", () => {
  expect(planDayProblem(TRY_7, NOT_DRAWABLE, HEART, HEART_DAY)).toBe(TRY_7);
});

test("without a plan's run, another problem or another request: as always", () => {
  mockShapesOn = true;
  expect(planDayProblem(TRY_7, NOT_DRAWABLE, HEART, null)).toBe(TRY_7);
  const offline: RouteProblem = { kind: "no_api_url" };
  expect(planDayProblem(TRY_7, offline, HEART, HEART_DAY)).toBe(TRY_7);
  // The runner asked another distance, or another sport: not the plan's run.
  const farther = { ...HEART, distance_m: 9000 };
  expect(planDayProblem(TRY_7, NOT_DRAWABLE, farther, HEART_DAY)).toBe(TRY_7);
  const ride = { ...HEART, activity: "cycling" } as RouteRequest;
  expect(planDayProblem(TRY_7, NOT_DRAWABLE, ride, HEART_DAY)).toBe(TRY_7);
});

test("a shape that does not fit: the circle and «Record freely», no 7 km", () => {
  mockShapesOn = true;
  expect(planDayProblem(TRY_7, NOT_DRAWABLE, HEART, HEART_DAY)).toEqual({
    text: "This shape does not fit the roads here. The circle almost always does.",
    circle: true,
    recordFreely: true,
  });
});

test("the catalogue's list makes way for the circle", () => {
  mockShapesOn = true;
  const listed: ProblemText = { text: "Pick another shape.", pickShape: true };
  const shown = planDayProblem(listed, NOT_DRAWABLE, HEART, HEART_DAY);
  expect(shown.pickShape).toBeUndefined();
  expect(shown.circle).toBe(true);
  expect(shown.recordFreely).toBe(true);
});

test("a distance within a tenth of the day's stays, with its words", () => {
  mockShapesOn = true;
  const near: ProblemText = { text: "Try 4.4 km instead.", tryDistanceM: 4400 };
  expect(planDayProblem(near, NOT_DRAWABLE, HEART, HEART_DAY)).toEqual({
    text: "Try 4.4 km instead.",
    tryDistanceM: 4400,
    circle: true,
    recordFreely: true,
  });
  const over: ProblemText = { text: "Try 4.5 km instead.", tryDistanceM: 4401 };
  expect(
    planDayProblem(over, NOT_DRAWABLE, HEART, HEART_DAY).tryDistanceM,
  ).toBeUndefined();
});

test("the circle that does not fit: the list and «Record freely»", () => {
  mockShapesOn = true;
  const circleDay: PlanDay = {
    ...HEART_DAY,
    shape: { kind: "shape", shape: "circle" },
  };
  const circle: RouteRequest = { ...HEART, shape: "circle" };
  const listed: ProblemText = { text: "Pick another shape.", pickShape: true };
  expect(planDayProblem(listed, NOT_DRAWABLE, circle, circleDay)).toEqual({
    text: "Pick another shape.",
    pickShape: true,
    recordFreely: true,
  });
});

test("never a distance more than a tenth over the day's", () => {
  mockShapesOn = true;
  for (let day = 2000; day <= 21_097; day += 1000) {
    const planDay: PlanDay = { ...HEART_DAY, metres: day };
    for (let asked = day * 0.8; asked <= day * PLAN_DAY_MOST; asked += day / 20) {
      for (let offered = 500; offered <= 42_000; offered += 250) {
        const shown = planDayProblem(
          { text: "Try.", tryDistanceM: offered },
          NOT_DRAWABLE,
          { ...HEART, distance_m: asked },
          planDay,
        );
        if (shown.tryDistanceM !== undefined) {
          expect(shown.tryDistanceM).toBeLessThanOrEqual(day * PLAN_DAY_MOST);
        }
        expect(shown.recordFreely).toBe(true);
      }
    }
  }
});
