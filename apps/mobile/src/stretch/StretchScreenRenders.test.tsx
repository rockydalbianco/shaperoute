import { act, render } from "@testing-library/react-native";
import { AccessibilityInfo, Animated } from "react-native";

import { ALL_EXERCISES } from "./allExercises";
import type { Exercise } from "./exercises";
import { READY_S, StretchScreen, TICK_MS } from "./StretchScreen";

// TASK-535 (O6, closed in part C): the stretching screen counts down once a
// second, but the figure is given no seconds and is memo (part A), so a
// hold does not build its nodes again; only a new pose or side does.

jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock("./chime", () => ({ chime: () => {}, tick: () => {} }));

beforeEach(() => {
  jest.useFakeTimers();
  jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const wait = (seconds: number) =>
  act(() => jest.advanceTimersByTimeAsync(seconds * TICK_MS));

const SIDE = ALL_EXERCISES.find(
  (one) => one.front === undefined && !one.sides,
) as Exercise;
const FRONT = ALL_EXERCISES.find(
  (one) => one.front !== undefined && !one.sides,
) as Exercise;

test.each([
  ["from the side", SIDE],
  ["from the front", FRONT],
])(
  "ten seconds of a hold %s build no node of the figure again",
  async (_, exercise) => {
    const held: readonly Exercise[] = [{ ...exercise, seconds: 30 }];
    await render(<StretchScreen exercises={held} onLeave={() => {}} />);
    // Into the hold, its breath going.
    await wait(READY_S + 1);
    const interpolate = jest.spyOn(Animated.Value.prototype, "interpolate");
    await wait(10);
    expect(interpolate).not.toHaveBeenCalled();
  },
);
