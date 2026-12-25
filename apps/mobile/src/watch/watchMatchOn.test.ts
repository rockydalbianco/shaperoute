import { MIN_PHONE_BUILD_FOR_MATCH, WATCH_MATCH_ON } from "./watchMatchOn";
import { OUTDOOR, wakeConfiguration, wakerOf } from "./watchWake";

// The match from the wrist (TASK-552 part F6): on from the phone build that
// carries the watch app with the five sports and their buttons, 1.3.0.

/** Apple's number of each: futsal is football, padel is tennis. */
const FIVE = { football: 41, futsal: 41, basketball: 6, tennis: 48, padel: 48 };

/** The switch in an app of this build, read from a fresh copy of the module. */
function onWith(buildNumber: string | null): boolean {
  let on = false;
  jest.isolateModules(() => {
    jest.doMock("expo-constants", () => ({
      __esModule: true,
      default: { platform: { ios: { buildNumber } } },
    }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    on = (require("./watchMatchOn") as typeof import("./watchMatchOn")).WATCH_MATCH_ON;
  });
  return on;
}

test("on from the build of 1.3.0; off on 1.2.2, whose watch does not know the match", () => {
  expect(MIN_PHONE_BUILD_FOR_MATCH).toBe(20);
  expect(onWith("20")).toBe(true);
  expect(onWith("27")).toBe(true);
  expect(onWith("19")).toBe(false);
  // Expo Go has none.
  expect(onWith(null)).toBe(false);
});

test("on: the phone wakes the watch with Apple's own type, outdoors", () => {
  for (const [activity, activityType] of Object.entries(FIVE)) {
    expect(wakeConfiguration(activity, true, true)).toEqual({
      activityType,
      locationType: OUTDOOR,
    });
  }
  // The watch does not offer golf yet.
  expect(wakeConfiguration("golf", true, true)).toBeNull();
});

test("off: no wake for them, the other sports as ever", () => {
  for (const activity of Object.keys(FIVE)) {
    expect(wakeConfiguration(activity, true, false)).toBeNull();
  }
  expect(wakeConfiguration("running", true, false)).toEqual({
    activityType: 37,
    locationType: OUTDOOR,
  });
  expect(wakeConfiguration("surfing", true, false)).toEqual({
    activityType: 45,
    locationType: OUTDOOR,
  });
});

test("the phone of the tests has no build number, as Expo Go: nothing is asked", async () => {
  const kit = { startWatchApp: jest.fn(async () => true) };
  const wake = wakerOf(kit);
  expect(WATCH_MATCH_ON).toBe(false);
  for (const activity of Object.keys(FIVE)) {
    expect(await wake(activity)).toBe(false);
  }
  expect(kit.startWatchApp).not.toHaveBeenCalled();
});
