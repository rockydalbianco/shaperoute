import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text, type ViewStyle } from "react-native";

import { HOLD_STOP_MS, HoldButton } from "../screens/HoldButton";
import { color, paletteOf } from "../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { GlassDock } from "./GlassDock";
import { GLASS_DOCK_ON, glassDockOn } from "./glassDockOn";
import { contrastOf } from "./tint";
import { useReduceMotion } from "./useReduceMotion";

// The dock of what is being recorded and its «Stop» with the ring
// (TASK-690, ADR-0441).

// The channel this copy of the app takes its updates from. It is read
// first as the theme loads, by the switch of the black-and-yellow look
// (TASK-666), before the line below has run: then there is none yet.
let mockChannel: string | null = "production";
jest.mock("expo-updates", () => ({
  get channel() {
    return mockChannel;
  },
}));
jest.mock("./useReduceMotion", () => ({ useReduceMotion: jest.fn() }));

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(useReduceMotion).mockReturnValue(false);
});
afterEach(() => jest.useRealTimers());

const face = (id: string): ViewStyle =>
  StyleSheet.flatten(
    screen.getByTestId(id, { includeHiddenElements: true }).props.style,
  );
const turn = (id: string) => JSON.stringify(face(id).transform);

test("the glass is on in the testers' preview, and nowhere else yet", () => {
  expect(GLASS_DOCK_ON).toBe(false);
  for (const [channel, on] of [
    ["preview", true],
    ["production", false],
    [null, false],
  ] as const) {
    mockChannel = channel;
    expect(glassDockOn()).toBe(on);
  }
});

test("the dock holds its buttons on a full ground", async () => {
  await render(
    <GlassDock testID="dock">
      <Text>Pause</Text>
    </GlassDock>,
  );
  expect(screen.getByText("Pause")).toBeTruthy();
  expect(face("dock").backgroundColor).toBe(color.surface);
});

test("words and rings are read on the dock in every tone", () => {
  for (const tone of TONES) {
    for (let step = 0; step < BRIGHTNESS_STEPS; step++) {
      const palette = paletteOf({ ...DEFAULT_TONE, tone, [tone]: step });
      // The veil is the background's tint over the surface: between the two.
      for (const under of [palette.surface, palette.background]) {
        expect(contrastOf(palette.text, under)).toBeGreaterThanOrEqual(4.5);
        expect(contrastOf(palette.warning, under)).toBeGreaterThanOrEqual(3);
      }
    }
  }
});

test("without `docked` «Stop» is as it was: it fills, and has no ring", async () => {
  await render(<HoldButton onHeld={() => {}} />);
  expect(screen.getByTestId("stop-fill")).toBeTruthy();
  expect(screen.queryByTestId("stop-ring", { includeHiddenElements: true })).toBeNull();
  expect(StyleSheet.flatten(screen.getByText("Stop").props.style).color).toBe(
    color.textMuted,
  );
});

test("a docked «Stop» has the ring, the same name and the same hold", async () => {
  const held = jest.fn();
  await render(<HoldButton docked onHeld={held} />);
  expect(screen.queryByTestId("stop-fill")).toBeNull();
  const stop = screen.getByRole("button", { name: "Stop" });
  expect(stop.props.accessibilityHint).toBe("Hold to end the run");
  await fireEvent.press(stop);
  expect(held).not.toHaveBeenCalled();
  expect(screen.getByText("Hold to stop")).toBeTruthy();
  await fireEvent(stop, "longPress");
  expect(held).toHaveBeenCalledTimes(1);
  expect(HOLD_STOP_MS).toBe(1000);
});

test("with «Reduce Motion» the ring stands at steps, and goes back when let go", async () => {
  jest.mocked(useReduceMotion).mockReturnValue(true);
  await render(<HoldButton docked onHeld={() => {}} />);
  const stop = screen.getByTestId("stop-button");
  const empty = turn("stop-ring");
  await fireEvent(stop, "pressIn");
  const first = turn("stop-ring");
  expect(first).not.toBe(empty);
  await act(async () => jest.advanceTimersByTime(HOLD_STOP_MS / 4 + 1));
  expect(turn("stop-ring")).not.toBe(first);
  await fireEvent(stop, "pressOut");
  await act(async () => jest.advanceTimersByTime(HOLD_STOP_MS));
  expect(turn("stop-ring")).toBe(empty);
});
