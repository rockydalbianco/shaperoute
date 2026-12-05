import { act, renderHook, waitFor } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { reduceMotion, useSystemSetting } from "./systemPrefs";
import { useGlassMode } from "./useGlassMode";
import { useReduceMotion } from "./useReduceMotion";

// One question and one listener per setting for the whole app (TASK-535
// part F), however many components read it.

type Handler = (on: boolean) => void;

function phone(answer: Promise<boolean>) {
  const ask = jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockReturnValue(answer);
  const handlers: Handler[] = [];
  const remove = jest.fn();
  const listen = jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation(((
    event: string,
    handler: Handler,
  ) => {
    if (event === "reduceMotionChanged") {
      handlers.push(handler);
    }
    return { remove };
  }) as unknown as typeof AccessibilityInfo.addEventListener);
  return { ask, listen, handlers, remove };
}

// AccessibilityInfo is a mock already under jest-expo: what it was asked
// before this test does not count.
beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

test("many readers ask the phone once and listen once", async () => {
  const { ask, handlers } = phone(Promise.resolve(true));
  const { result } = await renderHook(() => [
    useReduceMotion(),
    useReduceMotion(),
    useSystemSetting(reduceMotion),
  ]);
  await waitFor(() => expect(result.current).toEqual([true, true, true]));
  expect(ask).toHaveBeenCalledTimes(1);
  expect(handlers).toHaveLength(1);

  await act(async () => {
    handlers[0](false);
  });
  expect(result.current).toEqual([false, false, false]);
});

test("a reader that comes after the answer has it from its first frame", async () => {
  phone(Promise.resolve(true));
  const first = await renderHook(() => useReduceMotion());
  await waitFor(() => expect(first.result.current).toBe(true));

  const frames: boolean[] = [];
  await renderHook(() => {
    const still = useReduceMotion();
    frames.push(still);
    return still;
  });
  expect(frames[0]).toBe(true);
});

test("when the last reader goes, the setting is let go and asked again by the next", async () => {
  const { ask, remove } = phone(Promise.resolve(true));
  const first = await renderHook(() => useReduceMotion());
  await waitFor(() => expect(first.result.current).toBe(true));
  await first.unmount();
  expect(remove).toHaveBeenCalledTimes(1);
  expect(reduceMotion.get()).toBe(false);

  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  const second = await renderHook(() => useReduceMotion());
  await act(async () => {});
  expect(second.result.current).toBe(false);
  expect(ask).toHaveBeenCalledTimes(2);
});

test("a late answer to a question asked before is not taken", async () => {
  let answer: (on: boolean) => void = () => {};
  phone(
    new Promise<boolean>((resolve) => {
      answer = resolve;
    }),
  );
  const first = await renderHook(() => useReduceMotion());
  await first.unmount();

  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  const second = await renderHook(() => useReduceMotion());
  await act(async () => {
    answer(true);
  });
  expect(second.result.current).toBe(false);
});

test("the glass reads its three settings once for every surface", async () => {
  const clear = jest
    .spyOn(AccessibilityInfo, "isReduceTransparencyEnabled")
    .mockResolvedValue(true);
  const darker = jest
    .spyOn(AccessibilityInfo, "isDarkerSystemColorsEnabled")
    .mockResolvedValue(false);
  const highText = jest
    .spyOn(AccessibilityInfo, "isHighTextContrastEnabled")
    .mockResolvedValue(false);
  const listen = jest
    .spyOn(AccessibilityInfo, "addEventListener")
    .mockImplementation((() => ({
      remove: jest.fn(),
    })) as unknown as typeof AccessibilityInfo.addEventListener);

  const { result } = await renderHook(() => [
    useGlassMode(),
    useGlassMode(),
    useGlassMode(),
  ]);
  await waitFor(() => expect(result.current).toEqual(["solid", "solid", "solid"]));
  expect(clear).toHaveBeenCalledTimes(1);
  expect(darker).toHaveBeenCalledTimes(1);
  expect(highText).toHaveBeenCalledTimes(1);
  expect(listen).toHaveBeenCalledTimes(3);
});
