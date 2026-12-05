import { act, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Animated, StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { exerciseByKey } from "./allExercises";
import { BREATH_SMALL, BreathCircle } from "./BreathCircle";
import { BREATH_S, flowSteps, SUN_HALF } from "./flows";
import { READY_S, StretchScreen, TICK_MS } from "./StretchScreen";

// The breath's circle and the screen around it (TASK-531 part D, ADR-0426).

jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
  useKeepAwake: jest.fn(),
}));

jest.mock("./chime", () => ({
  chime: () => {},
  tick: () => {},
}));

let reduceMotion = false;

beforeEach(() => {
  jest.useFakeTimers();
  reduceMotion = false;
  jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => {});
  jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockImplementation(() => Promise.resolve(reduceMotion));
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function wait(ms: number) {
  return act(() => jest.advanceTimersByTimeAsync(ms));
}

/** The circle's scale as drawn first. */
function scaleNow(): number {
  const style = StyleSheet.flatten(
    screen.getByTestId("stretch-breath", { includeHiddenElements: true }).props.style,
  );
  const transform = style.transform as { scale: number }[];
  return transform[0].scale;
}

describe("the breath's circle", () => {
  it("grows while breathing in, over the breath's seconds left", async () => {
    const timing = jest.spyOn(Animated, "timing");
    await render(
      <BreathCircle
        breath="in"
        breathKey={0}
        running
        secondsLeft={BREATH_S}
        size={100}
      />,
    );
    expect(scaleNow()).toBeCloseTo(BREATH_SMALL);
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0][1]).toMatchObject({
      toValue: 1,
      duration: BREATH_S * 1000,
      useNativeDriver: true,
    });
  });

  it("shrinks while breathing out", async () => {
    const timing = jest.spyOn(Animated, "timing");
    await render(
      <BreathCircle
        breath="out"
        breathKey={0}
        running
        secondsLeft={BREATH_S}
        size={100}
      />,
    );
    expect(scaleNow()).toBeCloseTo(1);
    expect(timing.mock.calls[0][1]).toMatchObject({ toValue: BREATH_SMALL });
  });

  it("stops on a pause and goes on for the seconds the breath still has", async () => {
    const timing = jest.spyOn(Animated, "timing");
    const circle = (running: boolean, left: number) => (
      <BreathCircle
        breath="in"
        breathKey={3}
        running={running}
        secondsLeft={left}
        size={100}
      />
    );
    await render(circle(false, BREATH_S));
    expect(timing).not.toHaveBeenCalled();
    await screen.rerender(circle(true, 2));
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0][1]).toMatchObject({ toValue: 1, duration: 2000 });
  });

  it("does not move with «Reduce Motion» on", async () => {
    reduceMotion = true;
    const timing = jest.spyOn(Animated, "timing");
    await render(
      <BreathCircle
        breath="in"
        breathKey={0}
        running
        secondsLeft={BREATH_S}
        size={100}
      />,
    );
    await wait(0);
    // Started before the phone answered, then stopped for good.
    const after = timing.mock.calls.length;
    await screen.rerender(
      <BreathCircle
        breath="out"
        breathKey={1}
        running
        secondsLeft={BREATH_S}
        size={100}
      />,
    );
    expect(timing.mock.calls.length).toBe(after);
  });
});

describe("the stretching screen's circle and buttons", () => {
  const FLOW = flowSteps(SUN_HALF, 2, 1);

  it("shows the circle in a sequence's holds, not while getting ready", async () => {
    await render(<StretchScreen onLeave={jest.fn()} exercises={FLOW} />);
    expect(
      screen.queryByTestId("stretch-breath", { includeHiddenElements: true }),
    ).toBeNull();
    await wait(TICK_MS * READY_S);
    expect(screen.getByText("Breathe in")).toBeTruthy();
    expect(
      screen.getByTestId("stretch-breath", { includeHiddenElements: true }),
    ).toBeTruthy();
    await wait(TICK_MS * BREATH_S);
    expect(screen.getByText("Breathe out")).toBeTruthy();
    expect(
      screen.getByTestId("stretch-breath", { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it("shows no circle in any other session", async () => {
    await render(
      <StretchScreen onLeave={jest.fn()} exercises={[exerciseByKey("lowLunge")!]} />,
    );
    await wait(TICK_MS * (READY_S + 2));
    expect(
      screen.queryByTestId("stretch-breath", { includeHiddenElements: true }),
    ).toBeNull();
  });

  it("fills «Pause», the button most pressed, with the accent", async () => {
    await render(<StretchScreen onLeave={jest.fn()} exercises={FLOW} />);
    const pause = StyleSheet.flatten(
      screen.getByRole("button", { name: "Pause" }).props.style,
    );
    expect(pause.backgroundColor).toBe(color.accent);
    const skip = StyleSheet.flatten(
      screen.getByRole("button", { name: "Skip" }).props.style,
    );
    expect(skip.backgroundColor).toBe(color.surfaceRaised);
  });
});
