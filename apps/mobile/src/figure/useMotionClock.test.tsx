import { act, render } from "@testing-library/react-native";
import { useEffect } from "react";
import { Animated, AppState, type AppStateStatus } from "react-native";

import * as reduceMotion from "../ui/useReduceMotion";
import { useMotionClock } from "./useMotionClock";

const MS = 4000;
let clock: Animated.Value;

function Clock({
  running = true,
  still = false,
}: {
  running?: boolean;
  still?: boolean;
}) {
  const value = useMotionClock({ ms: MS, shown: 0.4, running, still });
  useEffect(() => {
    clock = value;
  }, [value]);
  return null;
}

const now = () => (clock as unknown as { __getValue: () => number }).__getValue();
const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

/** What each animation was asked for. */
let asked: Animated.TimingAnimationConfig[] = [];
let changeApp: ((state: AppStateStatus) => void)[] = [];
const removed = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  changeApp = [];
  asked = [];
  // Nothing moves on a native side that is not there: played here instead.
  const timing = Animated.timing;
  jest.spyOn(Animated, "timing").mockImplementation((value, config) => {
    asked.push(config);
    return timing(value, { ...config, useNativeDriver: false });
  });
  removed.mockClear();
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    changeApp.push(listener as (state: AppStateStatus) => void);
    return { remove: removed } as unknown as ReturnType<
      typeof AppState.addEventListener
    >;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("it goes round, on the native side and never as an interaction", async () => {
  await render(<Clock />);
  await pass(MS / 4);
  expect(now()).toBeCloseTo(0.25, 1);
  await pass(MS);
  expect(now()).toBeCloseTo(0.25, 1);
  expect(asked.length).toBeGreaterThan(0);
  for (const config of asked) {
    expect(config).toMatchObject({ useNativeDriver: true, isInteraction: false });
  }
});

test("a pause holds it where it is, and it goes on from there", async () => {
  const { rerender } = await render(<Clock />);
  await pass(MS / 2);
  await rerender(<Clock running={false} />);
  const held = now();
  expect(held).toBeCloseTo(0.5, 1);
  await pass(MS);
  expect(now()).toBe(held);
  await rerender(<Clock />);
  await pass(MS / 4);
  expect(now()).toBeCloseTo(0.75, 1);
  // Past the end of the cycle left half way, it goes round again.
  await pass(MS / 2);
  expect(now()).toBeCloseTo(0.25, 1);
});

test("with the app behind another it stops, and goes on when it is back", async () => {
  await render(<Clock />);
  await pass(MS / 4);
  await act(async () => changeApp.forEach((change) => change("background")));
  const held = now();
  await pass(MS);
  expect(now()).toBe(held);
  await act(async () => changeApp.forEach((change) => change("active")));
  await pass(MS / 4);
  expect(now()).toBeCloseTo(held + 0.25, 1);
});

test("gone from the screen, it leaves no timer and no listener", async () => {
  const { unmount } = await render(<Clock />);
  await pass(MS / 4);
  expect(jest.getTimerCount()).toBeGreaterThan(0);
  await unmount();
  await pass(0);
  const left = now();
  await pass(MS / 2);
  expect(now()).toBe(left);
  expect(jest.getTimerCount()).toBe(0);
  expect(removed).toHaveBeenCalledTimes(changeApp.length);
});

test("a still one waits at the moment that says the exercise", async () => {
  await render(<Clock running={false} still />);
  await pass(MS);
  expect(now()).toBe(0.4);
});

test("with «Reduce Motion» it stays at that moment, even when it should run", async () => {
  jest.spyOn(reduceMotion, "useReduceMotion").mockReturnValue(true);
  await render(<Clock />);
  await pass(MS);
  expect(now()).toBe(0.4);
  expect(asked).toHaveLength(0);
});
