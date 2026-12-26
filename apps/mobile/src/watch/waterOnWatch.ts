import Constants from "expo-constants";
import { Platform } from "react-native";

import { fromPhoneBuild } from "./phoneBuild";
import { WATCH_MATCH_ON } from "./watchMatchOn";
import { WATCH_MATCH_SPORTS } from "./watchMessages";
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
 * open on its list of sports. `buildNumber` as `fromPhoneBuild` reads it.
 */
export function waterOnWatchFor(
  buildNumber: string | null | undefined,
  os: string = Platform.OS,
): boolean {
  return fromPhoneBuild(MIN_PHONE_BUILD_FOR_WATER, buildNumber, os);
}

/** The phone this runs on, read once. */
export const WATER_ON_WATCH = waterOnWatchFor(Constants.platform?.ios?.buildNumber);

/** Whether the phone wakes the watch for `sport`: offered there, and, on
 * the water, only once `waterOn`; with a match (football, tennis…), only
 * once `matchOn`. */
export function phoneWakesFor(
  sport: WatchSport,
  waterOn: boolean = WATER_ON_WATCH,
  matchOn: boolean = WATCH_MATCH_ON,
): boolean {
  if (!sport.onWatch) {
    return false;
  }
  if ((WATCH_MATCH_SPORTS as readonly string[]).includes(sport.activity)) {
    return matchOn;
  }
  return waterOn || sport.speed === null;
}
