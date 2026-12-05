import { act, renderHook } from "@testing-library/react-native";

import { useNow } from "./useNow";
import { forgetHeldWorkout, startGymWorkout, TICK_MS, useWorkout } from "./useWorkout";

// The time that moves is read only where it shows (TASK-535 part D).

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const T0 = Date.UTC(2026, 11, 5, 17);

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
  forgetHeldWorkout();
});
afterEach(() => {
  jest.useRealTimers();
  forgetHeldWorkout();
});

test("the time moves with the workout's tick while on, and stops when off", async () => {
  startGymWorkout(T0, null);
  const { result, rerender } = await renderHook(
    ({ on }: { on: boolean }) => {
      useWorkout();
      return useNow(on);
    },
    { initialProps: { on: true } },
  );
  await act(async () => {
    jest.advanceTimersByTime(3 * TICK_MS);
  });
  expect(result.current).toBe(T0 + 3 * TICK_MS);

  let draws = 0;
  await rerender({ on: false });
  const off = await renderHook(() => {
    draws += 1;
    return useNow(false);
  });
  const drawn = draws;
  await act(async () => {
    jest.advanceTimersByTime(5 * TICK_MS);
  });
  // Off: not drawn again by the tick.
  expect(draws).toBe(drawn);
  expect(off.result.current).toBeLessThanOrEqual(T0 + 3 * TICK_MS);
});

test("a fixed time holds still", async () => {
  const { result } = await renderHook(() => useNow(true, 1234));
  await act(async () => {
    jest.advanceTimersByTime(3 * TICK_MS);
  });
  expect(result.current).toBe(1234);
});

test("a workout under way is not drawn again each second", async () => {
  startGymWorkout(T0, null);
  let draws = 0;
  const { result } = await renderHook(() => {
    draws += 1;
    return useWorkout();
  });
  expect(result.current.workout).not.toBeNull();
  const before = draws;
  await act(async () => {
    jest.advanceTimersByTime(10 * TICK_MS);
  });
  // Nothing changed in the workout: nothing drawn again.
  expect(draws).toBe(before);
});
