import type { WatchSport } from "./watchSports";

/**
 * Whether the phone wakes the Apple Watch for the water sports (TASK-533
 * part F2, ADR-0428). The watch app that knows sailing, windsurfing,
 * kitesurfing and surfing comes with the next native build; the watch of
 * today has none of them, and woken for one it would open on its list of
 * sports and stay there. Off until that build: the phone then records
 * them on its own, as before part F. A pull request of one line turns it
 * on at the native cut.
 */
export const WATER_ON_WATCH = false;

/** Whether the phone wakes the watch for `sport`: offered there, and, on
 * the water, only once `waterOn`. */
export function phoneWakesFor(
  sport: WatchSport,
  waterOn: boolean = WATER_ON_WATCH,
): boolean {
  return sport.onWatch && (waterOn || sport.speed === null);
}
