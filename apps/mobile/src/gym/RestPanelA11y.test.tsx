/**
 * What a screen reader hears of a rest (TASK-541): «−15 s» and «+15 s» in
 * words, and only «Rest over — next set» when the rest ran out (the user's
 * choice «Solo alla fine»).
 */
import { render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { RestPanel } from "./RestPanel";
import type { Rest } from "./restTimer";

const REST: Rest = { fromMs: 0, endsMs: 60_000 };

let said: jest.SpyInstance;

beforeEach(() => {
  said = jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => {});
  // React Native's jest setup has it as a mock already: its calls stay.
  said.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** The panel at `nowMs`, the phone's clock there too. */
function panel(nowMs: number) {
  jest.spyOn(Date, "now").mockReturnValue(nowMs);
  return (
    <RestPanel
      rest={REST}
      nowMs={nowMs}
      next={null}
      onShift={() => {}}
      onSkip={() => {}}
      onChoose={() => {}}
    />
  );
}

test("«−15 s» and «+15 s» are read in words", async () => {
  await render(panel(1_000));
  expect(screen.getByTestId("rest-less").props.accessibilityLabel).toBe(
    "15 seconds less rest",
  );
  expect(screen.getByTestId("rest-more").props.accessibilityLabel).toBe(
    "15 seconds more rest",
  );
});

test("no countdown is said while the rest runs", async () => {
  const { rerender } = await render(panel(20_000));
  for (const nowMs of [30_800, 45_000, 51_000, 59_400]) {
    await rerender(panel(nowMs));
  }
  expect(said).not.toHaveBeenCalled();
});

test("the end is said when the rest ran out", async () => {
  const { unmount } = await render(panel(59_400));
  // The next tick finds the rest over, and the panel goes.
  jest.spyOn(Date, "now").mockReturnValue(60_000);
  await unmount();
  expect(said).toHaveBeenCalledWith("Rest over — next set");
});

test("a «Skip» before the end says nothing", async () => {
  const { unmount } = await render(panel(20_000));
  await unmount();
  expect(said).not.toHaveBeenCalled();
});
