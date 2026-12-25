/**
 * The recording under a match on its own screen (TASK-552 part N1): it
 * never pauses by itself and says no kilometres, taken up again after the
 * app was closed too; the auto-pause chosen for a run is left as it was;
 * with the screen's switch off, they are recorded as before.
 */
import type { LatLon } from "@shaperoute/shared-types";
import { act, renderHook } from "@testing-library/react-native";
import * as Location from "expo-location";
import * as Speech from "expo-speech";

import type { Sport } from "../settings/sport";
import {
  AUTO_PAUSE_AFTER_MS,
  runControl,
  setAutoPause,
  skipCountdown,
} from "./runControl";
import { clearRun, loadRun } from "./trackStore";
import { useFreeRun } from "./useFreeRun";

let mockSport: Sport = "tennis";
jest.mock("../settings/sport", () => ({
  ...jest.requireActual("../settings/sport"),
  loadSport: () => mockSport,
}));
let mockPlayOn = true;
jest.mock("../match/play/courtPlayOn", () => ({ courtPlayOn: () => mockPlayOn }));
jest.mock("../golf/golfOn", () => ({ GOLF_ON: true }));
jest.mock("expo-speech", () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock("expo-location", () => ({
  Accuracy: { BestForNavigation: 6 },
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  watchPositionAsync: jest.fn(),
}));
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const START: LatLon = [46.0122, 11.2986];
const METRE = 1 / 111_195;
let onPosition: (position: Location.LocationObject) => void = () => {};

beforeEach(() => {
  jest.useFakeTimers({ now: 1_800_000_000_000 });
  mockSport = "tennis";
  mockPlayOn = true;
  clearRun();
  setAutoPause(true);
  jest.mocked(Speech.speak).mockClear();
  jest
    .mocked(Location.watchPositionAsync)
    .mockImplementation(async (_options, back) => {
      onPosition = back;
      return { remove: jest.fn() };
    });
});

afterEach(() => {
  jest.useRealTimers();
});

function at(northM: number) {
  onPosition({
    coords: { latitude: START[0] + northM * METRE, longitude: START[1], accuracy: 5 },
    timestamp: Date.now(),
  } as Location.LocationObject);
}

/** Records, walks past a kilometre, then stands still long enough. */
async function outing() {
  const hook = await renderHook(() => useFreeRun(true));
  await act(async () => {
    skipCountdown();
    for (let i = 0; i <= 110; i += 1) {
      at(i * 10);
      jest.advanceTimersByTime(3000);
    }
  });
  await act(async () => {
    jest.advanceTimersByTime(AUTO_PAUSE_AFTER_MS * 3);
  });
  return hook;
}

test.each(["tennis", "padel", "football", "futsal", "basketball", "golf"] as Sport[])(
  "%s: no pause by standing still, no kilometre said",
  async (sport) => {
    mockSport = sport;
    const { unmount } = await outing();
    expect(runControl()).toMatchObject({ phase: "running", autoPause: false });
    expect(Speech.speak).not.toHaveBeenCalled();
    expect(loadRun()?.track.distanceM).toBeGreaterThan(1000);
    expect(loadRun()?.track.pauses ?? []).toEqual([]);
    // The runs' choice is the one of before.
    await unmount();
    expect(runControl().autoPause).toBe(true);
  },
);

test("the auto-pause turned off for the runs stays off after a match", async () => {
  setAutoPause(false);
  const { unmount } = await outing();
  setAutoPause(true);
  expect(runControl().autoPause).toBe(false);
  await unmount();
  expect(runControl().autoPause).toBe(false);
});

test("taken up again after the app was closed, it still does not pause", async () => {
  const first = await outing();
  await first.unmount();
  const again = await renderHook(() => useFreeRun(true));
  expect(runControl().phase).toBe("running");
  await act(async () => {
    jest.advanceTimersByTime(AUTO_PAUSE_AFTER_MS * 3);
  });
  expect(runControl().phase).toBe("running");
  expect(Speech.speak).not.toHaveBeenCalled();
  await again.unmount();
});

test.each([
  ["tennis", false],
  ["padel", false],
  ["run", true],
  ["football", false],
  ["futsal", false],
  ["basketball", false],
  ["golf", false],
] as [Sport, boolean][])(
  "%s with the switch %s: the pause and the voice as before",
  async (sport, on) => {
    mockSport = sport;
    mockPlayOn = on;
    const { unmount } = await outing();
    expect(runControl()).toMatchObject({ phase: "paused", auto: true });
    expect(Speech.speak).toHaveBeenCalled();
    await unmount();
  },
);
