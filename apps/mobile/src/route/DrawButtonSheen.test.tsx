import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { runAnimationsOnJs } from "../ui/animationsOnJs.testing";
import { useReduceMotion } from "../ui/useReduceMotion";
import { DrawButton, SHEEN_PASS_MS, SHEEN_PAUSE_MS } from "./RoutePanel";

// «Draw route» stays yellow, with the sketch's sheen crossing it (TASK-523
// part D, the user's choice of 2026-12-02).

jest.mock("../ui/useReduceMotion");
const reduceMotion = jest.mocked(useReduceMotion);

const hidden = { includeHiddenElements: true };

async function laidOut(enabled: boolean) {
  await render(<DrawButton enabled={enabled} onDraw={jest.fn()} testID="draw-route" />);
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
