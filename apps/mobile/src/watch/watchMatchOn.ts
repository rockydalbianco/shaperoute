import Constants from "expo-constants";

import { fromPhoneBuild } from "./phoneBuild";

/**
 * The first iPhone build whose Apple Watch app offers football, futsal,
 * basketball, tennis, padel and golf, each with the page of its match
 * (TASK-552 part F, ADR-0436): the EAS build number of 1.3.0 (1.2.2 is
 * build 19). It goes up if a build 20 is made without them.
 */
export const MIN_PHONE_BUILD_FOR_MATCH = 20;

/**
 * The match from the wrist: the phone wakes the Apple Watch for those
 * sports, sends it the match it records and takes the taps of its buttons,
 * those of a workout the watch recorded alone too. Only on a phone build
 * from `MIN_PHONE_BUILD_FOR_MATCH`: the watch of 1.2.2 knows neither the
 * sports nor the messages, so there an update of the app changes nothing.
 * Off on Android, as the buttons of the Wear OS watch (`WEAR_MATCH_ON`).
 */
export const WATCH_MATCH_ON: boolean = fromPhoneBuild(
  MIN_PHONE_BUILD_FOR_MATCH,
  Constants.platform?.ios?.buildNumber,
);
