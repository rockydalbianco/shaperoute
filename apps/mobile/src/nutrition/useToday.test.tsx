import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { OnScreenContext } from "../ui/backLayers";
import { useShownDay, useToday } from "./useToday";

// The phone's day on a page that stays open (TASK-678). The clocks that
// change and the time zones are lived in dayClock.test.ts.

const MINUTE = 60 * 1000;
let onScreen = true;

function Page({ children }: { children: ReactNode }) {
  return (
    <OnScreenContext.Provider value={onScreen}>{children}</OnScreenContext.Provider>
  );
}

beforeEach(() => {
  onScreen = true;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

function wait(minutes: number) {
  return act(async () => {
    jest.advanceTimersByTime(minutes * MINUTE);
  });
}

test("the day changes at midnight with the page on screen", async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 22, 40));
  const { result } = await renderHook(() => useToday(), { wrapper: Page });
  await wait(79);
  expect(result.current).toBe("2026-12-23");
  await wait(1);
  expect(result.current).toBe("2026-12-24");
});

test("out of sight no timer runs, and the day is read again on the way back", async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 22, 0));
  const { result, rerender } = await renderHook(() => useToday(), { wrapper: Page });

  onScreen = false;
  await rerender(undefined);
  // Nine hours, midnight among them: a clock still running would say so.
  await wait(9 * 60);
  expect(result.current).toBe("2026-12-23");

  onScreen = true;
  await rerender(undefined);
  expect(result.current).toBe("2026-12-24");
});

test("a day given by a test stays still", async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 23, 59));
  const { result } = await renderHook(() => useToday("2026-11-23"), { wrapper: Page });
  await wait(5);
  expect(result.current).toBe("2026-11-23");
});

type Turn = { today: string; held?: boolean };

function shown(start: Turn) {
  return renderHook(({ today, held }: Turn) => useShownDay(today, held), {
    initialProps: start,
  });
}

test("a page on today goes with it, also over some days, also back", async () => {
  const { result, rerender } = await shown({ today: "2026-12-23" });
  await rerender({ today: "2026-12-24" });
  expect(result.current[0]).toBe("2026-12-24");
  await rerender({ today: "2026-12-28" });
  expect(result.current[0]).toBe("2026-12-28");
  // A flight to the west.
  await rerender({ today: "2026-12-27" });
  expect(result.current[0]).toBe("2026-12-27");
});

test("a page on another day stays there, and follows again once back on today", async () => {
  const { result, rerender } = await shown({ today: "2026-12-23" });
  await act(async () => result.current[1]("2026-12-20"));
  await rerender({ today: "2026-12-24" });
  expect(result.current[0]).toBe("2026-12-20");

  await act(async () => result.current[1]("2026-12-24"));
  await rerender({ today: "2026-12-25" });
  expect(result.current[0]).toBe("2026-12-25");
});

test("held, it does not move; let go, it does", async () => {
  const { result, rerender } = await shown({ today: "2026-12-23", held: true });
  await rerender({ today: "2026-12-24", held: true });
  expect(result.current[0]).toBe("2026-12-23");
  await rerender({ today: "2026-12-24", held: false });
  expect(result.current[0]).toBe("2026-12-24");
});

test("held and taken elsewhere by hand, it stays where it was taken", async () => {
  const { result, rerender } = await shown({ today: "2026-12-23", held: true });
  await rerender({ today: "2026-12-24", held: true });
  await act(async () => result.current[1]("2026-12-22"));
  await rerender({ today: "2026-12-24", held: false });
  expect(result.current[0]).toBe("2026-12-22");
});
