import { act, renderHook } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { useOpenedDay } from "./useOpenedDay";

// The moment «Today» was opened (TASK-571 part B): still under the finger,
// new when the app comes back to the front on another day.

let changed: ((state: AppStateStatus) => void) | null = null;

beforeEach(() => {
  changed = null;
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
    changed = handler as (state: AppStateStatus) => void;
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function front(state: AppStateStatus = "active") {
  await act(async () => {
    changed?.(state);
  });
}

test("back to the front on the same day it keeps the moment it was opened", async () => {
  jest.setSystemTime(new Date(2026, 11, 5, 10, 0));
  const { result } = await renderHook(() => useOpenedDay());
  const opened = result.current;

  jest.setSystemTime(new Date(2026, 11, 5, 23, 59));
  await front();

  expect(result.current).toBe(opened);
});

test("back to the front on another day it takes the time now", async () => {
  jest.setSystemTime(new Date(2026, 11, 5, 22, 0));
  const { result } = await renderHook(() => useOpenedDay());

  jest.setSystemTime(new Date(2026, 11, 6, 7, 30));
  await front("background");
  expect(result.current.getDate()).toBe(5);
  await front();

  expect(result.current).toEqual(new Date(2026, 11, 6, 7, 30));
});

test("a moment given by a test never moves", async () => {
  const now = new Date(2026, 11, 5, 9, 0);
  jest.setSystemTime(new Date(2026, 11, 8, 9, 0));
  const { result } = await renderHook(() => useOpenedDay(now));

  await front();

  expect(result.current).toBe(now);
  expect(changed).toBeNull();
});
