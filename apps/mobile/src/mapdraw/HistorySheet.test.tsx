import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { HistoryRow } from "./history";
import { HistoryButton, HistorySheet, rowName } from "./HistorySheet";

// The sheet of «History» on «Draw on the map» (TASK-347 part E5): the
// steps, the newest on top, and a tap goes back to one.

/** `element` on a phone with no edges to keep clear of. */
const shown = (element: ReactElement) =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      {element}
    </SafeAreaProvider>,
  );

/** A line drawn, a heart in its place, turned; back at the heart. */
const ROWS: HistoryRow[] = [
  { at: 0, tool: null, done: true, here: false },
  { at: 1, tool: "draw", done: true, here: false },
  { at: 2, tool: "shape", done: true, here: true },
  { at: 3, tool: "turn", done: false, here: false },
];

test("each row is named by the tool of its step, the first the beginning", () => {
  expect(ROWS.map(rowName)).toEqual(["Beginning", "Draw", "Shape", "Turn"]);
  expect(rowName({ at: 4, tool: "start", done: true, here: true })).toBe("Start point");
  expect(rowName({ at: 4, tool: "picture", done: true, here: true })).toBe("Picture");
  expect(rowName({ at: 4, tool: "clear", done: true, here: true })).toBe("Clear all");
});

test("the newest on top, the one the map is at marked and not to tap", async () => {
  const onGoTo = jest.fn();
  await shown(<HistorySheet rows={ROWS} onGoTo={onGoTo} onClose={jest.fn()} />);
  expect(screen.getByRole("header", { name: "History" })).toBeTruthy();
  expect(
    screen.getByText("Tap a step to go back to it. Redo takes you forward again."),
  ).toBeTruthy();
  const names = screen
    .getAllByRole("button")
    .map((button) => button.props.accessibilityLabel)
    .filter((label) => label !== undefined);
  expect(names).toEqual(["3. Turn", "2. Shape", "1. Draw", "Beginning"]);
  const here = screen.getByRole("button", { name: "2. Shape" });
  expect(here).toBeSelected();
  expect(here).toBeDisabled();
});

test("a tap on a step goes to it, back or forward", async () => {
  const onGoTo = jest.fn();
  const onClose = jest.fn();
  await shown(<HistorySheet rows={ROWS} onGoTo={onGoTo} onClose={onClose} />);
  await fireEvent.press(screen.getByRole("button", { name: "Beginning" }));
  expect(onGoTo).toHaveBeenLastCalledWith(0);
  await fireEvent.press(screen.getByRole("button", { name: "3. Turn" }));
  expect(onGoTo).toHaveBeenLastCalledWith(3);
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalled();
});

test("the pill opens the sheet; a step chosen goes there", async () => {
  const goTo = jest.fn();
  await shown(<HistoryButton history={{ rows: ROWS, goTo }} />);
  expect(screen.queryByTestId("map-history-sheet")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "History" }));
  expect(screen.getByTestId("map-history-sheet")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "1. Draw" }));
  expect(goTo).toHaveBeenCalledWith(1);
});
