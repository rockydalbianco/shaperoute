/**
 * What a screen reader hears of a rest (TASK-541): «−15 s» and «+15 s» in
 * words, the seconds left at 30 s and 10 s, and «Rest over — next set» only
 * when the rest ran out.
 */
import { render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { REST_SAID_AT_S, RestPanel } from "./RestPanel";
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

test("the seconds left are said as the clock passes 30 s and 10 s", async () => {
  expect(REST_SAID_AT_S).toEqual([30, 10]);
  const { rerender } = await render(panel(20_000));
  expect(said).not.toHaveBeenCalled();
  await rerender(panel(29_500));
  expect(said).not.toHaveBeenCalled();
  // 30.5 s left still shows 0:31; at 29.2 s the clock has passed 30 s.
  await rerender(panel(30_800));
  expect(said).toHaveBeenLastCalledWith("30 seconds left");
  await rerender(panel(45_000));
  // A tick skipped (the phone was busy): 10 s is still said once.
  await rerender(panel(51_000));
  expect(said).toHaveBeenLastCalledWith("10 seconds left");
  await rerender(panel(55_000));
  expect(said).toHaveBeenCalledTimes(2);
});

test("a rest shorter than 30 s says nothing at its start", async () => {
  await render(panel(40_000));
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
