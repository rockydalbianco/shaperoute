import { tracklessReasonText } from "./tracklessReasonText";

// Why a workout with no route stays grey, in words (TASK-672 part A2).

test.each([
  ["metres", "No distance in Apple Health"],
  ["long", "Longer than 4 hours"],
  ["date", "Can't be added"],
  ["key", "Can't be added"],
  ["sport", "No route in Apple Health"],
  ["muw", "No route in Apple Health"],
] as const)("%s says «%s»", (reason, text) => {
  expect(tracklessReasonText(reason)).toBe(text);
});
