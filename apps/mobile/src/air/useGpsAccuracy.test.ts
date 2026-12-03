import { act, renderHook } from "@testing-library/react-native";
import * as Location from "expo-location";
import { createElement, type ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { OnScreenContext } from "../ui/backLayers";
import {
  GPS_EVERY_MS,
  useGpsAccuracy,
  watchAccuracy,
  type WatchAccuracy,
} from "./useGpsAccuracy";

// The GPS of «Ready to fly» only while someone can see it (TASK-534 part A,
// O3): «Draw» on screen and the app in front.

jest.mock("expo-location", () => ({
  Accuracy: { High: 4, BestForNavigation: 6 },
  getForegroundPermissionsAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

let appState: (next: AppStateStatus) => void = () => {};
let state: AppStateStatus = "active";

/** The app goes to `next`, as the phone tells it. */
async function goes(next: AppStateStatus) {
  state = next;
  await act(async () => appState(next));
}

beforeEach(() => {
  jest.clearAllMocks();
  state = "active";
  Object.defineProperty(AppState, "currentState", {
    configurable: true,
    get: () => state,
  });
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appState = listener;
    return { remove: jest.fn() };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** A watch that counts its starts and stops. */
function counted() {
  const stop = jest.fn();
  const watch = jest.fn<ReturnType<WatchAccuracy>, Parameters<WatchAccuracy>>(() =>
    Promise.resolve(stop),
  );
  return { watch, stop };
}

function onScreen(initial: boolean) {
  const value = { current: initial };
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(OnScreenContext.Provider, { value: value.current }, children);
  return { value, wrapper };
}

test("a tab out of sight reads no GPS; on screen it reads it, and stops when it leaves", async () => {
  const { watch, stop } = counted();
  const screen = onScreen(false);
  const { rerender } = await renderHook(() => useGpsAccuracy(true, watch), {
    wrapper: screen.wrapper,
  });
  expect(watch).not.toHaveBeenCalled();
  screen.value.current = true;
  await rerender({});
  expect(watch).toHaveBeenCalledTimes(1);
  screen.value.current = false;
  await rerender({});
  expect(stop).toHaveBeenCalledTimes(1);
  expect(watch).toHaveBeenCalledTimes(1);
});

test("the app behind another, or the step before, stops it; back in front, it reads again", async () => {
  const { watch, stop } = counted();
  await renderHook(() => useGpsAccuracy(true, watch));
  expect(watch).toHaveBeenCalledTimes(1);
  await goes("background");
  expect(stop).toHaveBeenCalledTimes(1);
  await goes("active");
  expect(watch).toHaveBeenCalledTimes(2);
  await goes("inactive");
  expect(stop).toHaveBeenCalledTimes(2);
});

test("not asked, nothing is read", async () => {
  const { watch } = counted();
  await renderHook(() => useGpsAccuracy(false, watch));
  expect(watch).not.toHaveBeenCalled();
});

test("the error is read with a high accuracy every 2 s, not the best for navigation", async () => {
  jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({
    granted: true,
  } as Location.LocationPermissionResponse);
  const remove = jest.fn();
  jest.mocked(Location.watchPositionAsync).mockResolvedValue({ remove });
  const stop = await watchAccuracy(() => {});
  expect(GPS_EVERY_MS).toBe(2000);
  expect(Location.watchPositionAsync).toHaveBeenCalledWith(
    { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 0 },
    expect.any(Function),
  );
  stop?.();
  expect(remove).toHaveBeenCalledTimes(1);
});
