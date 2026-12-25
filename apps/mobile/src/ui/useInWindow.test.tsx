import { act, renderHook } from "@testing-library/react-native";
import type { RefObject } from "react";
import { Dimensions, type View } from "react-native";

import { IN_WINDOW_MS, useInWindow } from "./useInWindow";

/** A view of 60 points at the height the test says. */
function viewAt(place: { y: number; height?: number }) {
  const measureInWindow = jest.fn(
    (answer: (x: number, y: number, width: number, height: number) => void) =>
      answer(0, place.y, 300, place.height ?? 60),
  );
  return {
    ref: { current: { measureInWindow } } as unknown as RefObject<View>,
    measureInWindow,
  };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("follows a view in and out of the window, and stops asking when it goes", async () => {
  const bottom = Dimensions.get("window").height;
  const place = { y: 100, height: 60 };
  const { ref, measureInWindow } = viewAt(place);
  const { result, unmount } = await renderHook(() => useInWindow(ref));
  expect(result.current).toBe(true);
  for (const [y, height, seen] of [
    [bottom + 1, 60, false],
    [bottom - 10, 60, true],
    [-61, 60, false],
    [-30, 60, true],
    // Of a hidden tab: no size.
    [0, 0, false],
  ] as const) {
    place.y = y;
    place.height = height;
    await act(async () => {
      jest.advanceTimersByTime(IN_WINDOW_MS);
    });
    expect(result.current).toBe(seen);
  }
  await unmount();
  const asked = measureInWindow.mock.calls.length;
  jest.advanceTimersByTime(IN_WINDOW_MS * 4);
  expect(measureInWindow).toHaveBeenCalledTimes(asked);
});
