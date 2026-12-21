import {
  MIN_PHONE_BUILD_FOR_WATER,
  WATER_ON_WATCH,
  waterOnWatchFor,
} from "./waterOnWatch";
import { OUTDOOR, wakeConfiguration, wakerOf } from "./watchWake";

const WATER = ["sailing", "windsurfing", "kitesurfing", "surfing"] as const;

test("on from the phone build that carries the new watch app", () => {
  const first = String(MIN_PHONE_BUILD_FOR_WATER);
  expect(waterOnWatchFor(first, "ios")).toBe(true);
  expect(waterOnWatchFor(String(MIN_PHONE_BUILD_FOR_WATER + 7), "ios")).toBe(true);
  // 1.2.1, build 18, and anything before: its watch does not know them.
  expect(waterOnWatchFor("18", "ios")).toBe(false);
  expect(waterOnWatchFor(String(MIN_PHONE_BUILD_FOR_WATER - 1), "ios")).toBe(false);
});

test("off with no build number to read, or one that is not a number", () => {
  // Expo Go has none.
  expect(waterOnWatchFor(null, "ios")).toBe(false);
  expect(waterOnWatchFor(undefined, "ios")).toBe(false);
  expect(waterOnWatchFor("", "ios")).toBe(false);
  expect(waterOnWatchFor("1.2.2", "ios")).toBe(false);
  expect(waterOnWatchFor("19a", "ios")).toBe(false);
});

test("off on Android, as before", () => {
  expect(waterOnWatchFor(String(MIN_PHONE_BUILD_FOR_WATER), "android")).toBe(false);
});

test("on: the phone wakes the watch with Apple's own type, outdoors", () => {
  expect(wakeConfiguration("sailing", true)).toEqual({
    activityType: 38,
    locationType: OUTDOOR,
  });
  for (const activity of ["windsurfing", "kitesurfing", "surfing"]) {
    expect(wakeConfiguration(activity, true)).toEqual({
      activityType: 45,
      locationType: OUTDOOR,
    });
  }
  // Still none for a sport the watch does not offer.
  expect(wakeConfiguration("swimming", true)).toBeNull();
});

test("off: no wake for the water sports, the other sports as ever", () => {
  for (const activity of WATER) {
    expect(wakeConfiguration(activity, false)).toBeNull();
  }
  expect(wakeConfiguration("running", false)).toEqual({
    activityType: 37,
    locationType: OUTDOOR,
  });
});

test("the phone of the tests has no build number, as Expo Go: the water sports stay off", async () => {
  const kit = { startWatchApp: jest.fn(async () => true) };
  const wake = wakerOf(kit);
  expect(WATER_ON_WATCH).toBe(false);
  for (const activity of WATER) {
    expect(await wake(activity)).toBe(false);
  }
  expect(kit.startWatchApp).not.toHaveBeenCalled();
});

test("the switch is read from the installed app's build number", () => {
  const read = (buildNumber: string | null): boolean => {
    let on = false;
    jest.isolateModules(() => {
      jest.doMock("expo-constants", () => ({
        __esModule: true,
        default: { platform: { ios: { buildNumber } } },
      }));
      // A fresh module, read with the mocked build number.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      on = (require("./waterOnWatch") as typeof import("./waterOnWatch"))
        .WATER_ON_WATCH;
    });
    return on;
  };
  expect(read(String(MIN_PHONE_BUILD_FOR_WATER))).toBe(true);
  expect(read("18")).toBe(false);
  expect(read(null)).toBe(false);
});
