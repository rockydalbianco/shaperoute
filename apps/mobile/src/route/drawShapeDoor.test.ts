import { act, renderHook } from "@testing-library/react-native";

import type { DayShape } from "../gym/shapePlan";
import {
  chooseDrawShape,
  forgetPlanDay,
  planDayOf,
  useDrawShapeAsker,
  usePlanDay,
} from "./drawShapeDoor";

// TASK-600 (ADR-0466): a run of a plan with shapes opens «Draw» with its
// shape written, and the day stays known until it is over.

const HEART: DayShape = { kind: "shape", shape: "heart" };
const RUN: DayShape = { kind: "word", word: "RUN" };
const TUESDAY = new Date(2026, 11, 8, 9);

afterEach(() => {
  forgetPlanDay();
  jest.useRealTimers();
});

test("the run's day is kept until the day is over", () => {
  chooseDrawShape(HEART, 4000, TUESDAY);
  expect(planDayOf(new Date(2026, 11, 8, 23, 59))).toEqual({
    shape: HEART,
    metres: 4000,
    on: "2026-12-08",
  });
  expect(planDayOf(new Date(2026, 11, 9, 0, 1))).toBeNull();
  forgetPlanDay();
  expect(planDayOf(TUESDAY)).toBeNull();
});

test("«Draw» hears of the shape, and the route's problems of the day", async () => {
  // Only the clock is the test's: the timers stay real.
  jest.useFakeTimers({
    now: TUESDAY,
    doNotFake: [
      "hrtime",
      "nextTick",
      "performance",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "requestIdleCallback",
      "cancelIdleCallback",
      "setImmediate",
      "clearImmediate",
      "setInterval",
      "clearInterval",
      "setTimeout",
      "clearTimeout",
    ],
  });
  const asked: DayShape[] = [];
  function remember(shape: DayShape): void {
    asked.push(shape);
  }
  const { result, unmount } = await renderHook(() => {
    useDrawShapeAsker(remember);
    return usePlanDay();
  });
  expect(result.current).toBeNull();
  await act(async () => chooseDrawShape(RUN, 9000));
  expect(asked).toEqual([RUN]);
  expect(result.current).toEqual({ shape: RUN, metres: 9000, on: "2026-12-08" });
  await act(async () => forgetPlanDay());
  expect(result.current).toBeNull();
  await unmount();
  chooseDrawShape(HEART, 4000);
  expect(asked).toEqual([RUN]);
});
