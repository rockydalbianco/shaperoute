import { WATER_ON_WATCH } from "./waterOnWatch";
import { OUTDOOR, wakeConfiguration, wakerOf } from "./watchWake";

const WATER = ["sailing", "windsurfing", "kitesurfing", "surfing"] as const;

test("off until the native cut", () => {
  expect(WATER_ON_WATCH).toBe(false);
});

test("off: the phone does not wake the watch for the water sports, as before part F", async () => {
  const kit = { startWatchApp: jest.fn(async () => true) };
  const wake = wakerOf(kit);
  for (const activity of WATER) {
    expect(wakeConfiguration(activity)).toBeNull();
    expect(await wake(activity)).toBe(false);
  }
  expect(kit.startWatchApp).not.toHaveBeenCalled();
  // The other sports as ever.
  expect(wakeConfiguration("running")).toEqual({
    activityType: 37,
    locationType: OUTDOOR,
  });
});

test("on: the phone wakes it with Apple's own type, outdoors", () => {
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
