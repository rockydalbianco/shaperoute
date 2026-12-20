import Constants from "expo-constants";
import { Platform } from "react-native";

import type { WatchSport } from "./watchSports";

/**
 * The first iPhone build whose Apple Watch app knows sailing, windsurfing,
 * kitesurfing and surfing (TASK-533 part F, ADR-0428): the EAS build number
 * of 1.2.2 (1.2.1 is build 18). The watch app travels inside the phone's,
 * so a phone from this build on carries the watch that knows them.
 */
export const MIN_PHONE_BUILD_FOR_WATER = 19;

/**
 * Whether the phone wakes the Apple Watch for the water sports. On since
 * the user's «accendi gli sport d'acqua sull'orologio» (2026-12-05), but
 * only on a phone build from `MIN_PHONE_BUILD_FOR_WATER`: the same update
 * reaches 1.2.1 too, whose older watch app, woken for one of them, would
 * open on its list of sports. `buildNumber` is the CFBundleVersion of the
 * installed app, never the update's; none (Expo Go) or not a number is
 * off, and so is Android, whose watch the phone does not wake.
 */
export function waterOnWatchFor(
  buildNumber: string | null | undefined,
  os: string = Platform.OS,
): boolean {
  if (os !== "ios" || buildNumber == null || !/^\d+$/.test(buildNumber)) {
    return false;
  }
  return Number(buildNumber) >= MIN_PHONE_BUILD_FOR_WATER;
}

/** The phone this runs on, read once. */
export const WATER_ON_WATCH = waterOnWatchFor(Constants.platform?.ios?.buildNumber);

/** Whether the phone wakes the watch for `sport`: offered there, and, on
 * the water, only once `waterOn`. */
export function phoneWakesFor(
  sport: WatchSport,
  waterOn: boolean = WATER_ON_WATCH,
): boolean {
  return sport.onWatch && (waterOn || sport.speed === null);
}
