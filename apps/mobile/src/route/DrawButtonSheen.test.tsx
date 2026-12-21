import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Animated, Easing, StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { runAnimationsOnJs } from "../ui/animationsOnJs.testing";
import { OnScreenContext } from "../ui/backLayers";
import { useReduceMotion } from "../ui/useReduceMotion";
import {
  DrawButton,
  SHEEN_CYCLE_MS,
  SHEEN_PASS_MS,
  SHEEN_PAUSE_MS,
  sheenAt,
} from "./RoutePanel";

// «Draw route» stays yellow, with the sketch's sheen crossing it (TASK-523
// part D, the user's choice of 2026-12-02).

jest.mock("../ui/useReduceMotion");
const reduceMotion = jest.mocked(useReduceMotion);

const hidden = { includeHiddenElements: true };

async function laidOut(enabled: boolean, onScreen = true) {
  await render(
    <OnScreenContext.Provider value={onScreen}>
      <DrawButton enabled={enabled} onDraw={jest.fn()} testID="draw-route" />
    </OnScreenContext.Provider>,
  );
  await fireEvent(screen.getByTestId("draw-route"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 340, height: 56 } },
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  runAnimationsOnJs();
  reduceMotion.mockReturnValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("on, the button is still yellow, and a sheen crosses it now and then", async () => {
  await laidOut(true);
  expect(
    StyleSheet.flatten(screen.getByTestId("draw-route").props.style),
  ).toMatchObject({
    backgroundColor: color.accent,
    overflow: "hidden",
  });
  const sheen = () => screen.getByTestId("draw-sheen", hidden);
  const at = () =>
    (
      StyleSheet.flatten(sheen().props.style).transform as unknown as {
        translateX?: number;
      }[]
    )[0].translateX as number;
  const start = at();
  await act(() => jest.advanceTimersByTime(SHEEN_PAUSE_MS + SHEEN_PASS_MS / 2));
  expect(at()).toBeGreaterThan(start);
  // Light over the yellow, never stopping the words being read.
  expect(sheen().props.pointerEvents).toBe("none");
});

test("off, no sheen: nothing calls for a tap", async () => {
  await laidOut(false);
  expect(screen.queryByTestId("draw-sheen", hidden)).toBeNull();
});

test("with «Reduce Motion», no sheen", async () => {
  reduceMotion.mockReturnValue(true);
  await laidOut(true);
  expect(screen.queryByTestId("draw-sheen", hidden)).toBeNull();
});

test("its words are as before: what it draws and how far", async () => {
  await render(<DrawButton enabled onDraw={jest.fn()} label="Draw a 5.0 km heart" />);
  expect(screen.getByRole("button", { name: "Draw a 5.0 km heart" })).toBeOnTheScreen();
});

// TASK-557 part A: one native timing instead of a JS delay, and no frames
// while nobody sees the button.

test("the sheen keeps its pause and its pass, to the frame", () => {
  // As before: still for SHEEN_PAUSE_MS, then SHEEN_PASS_MS of the quad curve.
  const before = (ms: number) =>
    ms <= SHEEN_PAUSE_MS
      ? 0
      : Easing.inOut(Easing.quad)((ms - SHEEN_PAUSE_MS) / SHEEN_PASS_MS);
  for (let ms = 0; ms <= SHEEN_CYCLE_MS; ms += 10) {
    expect(sheenAt(ms / SHEEN_CYCLE_MS)).toBeCloseTo(before(ms), 10);
  }
  expect(sheenAt(0)).toBe(0);
  expect(sheenAt(1)).toBeCloseTo(1, 10);
});

test("one native timing loops, with no JS delay between passes", async () => {
  const delay = jest.spyOn(Animated, "delay");
  const timing = jest.spyOn(Animated, "timing");
  await laidOut(true);
  expect(delay).not.toHaveBeenCalled();
  expect(timing).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ duration: SHEEN_CYCLE_MS, useNativeDriver: true }),
  );
});

test("out of sight the sheen rests, and moves again back on screen", async () => {
  const loop = jest.spyOn(Animated, "loop");
  await laidOut(true, false);
  expect(loop).not.toHaveBeenCalled();
  await screen.rerender(
    <OnScreenContext.Provider value>
      <DrawButton enabled onDraw={jest.fn()} testID="draw-route" />
    </OnScreenContext.Provider>,
  );
  expect(loop).toHaveBeenCalledTimes(1);
});
