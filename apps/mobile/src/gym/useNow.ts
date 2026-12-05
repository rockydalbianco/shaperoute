import { useSyncExternalStore } from "react";

import { clockNow, subscribeClock } from "./useWorkout";

function still(): () => void {
  return () => {};
}

/**
 * The time now, moving each second while `on` and a workout lasts
 * (TASK-535 part D): read only by the small pieces of the workout that show
 * it (the clock, the rest, «Still training?»), so the rest of the screen is
 * not drawn again every second. It follows the workout's own tick
 * (`useWorkout`), with no timer of its own. `fixed`, for the tests, holds
 * it still.
 */
export function useNow(on: boolean, fixed?: number): number {
  const ticking = on && fixed === undefined;
  const now = useSyncExternalStore(
    ticking ? subscribeClock : still,
    clockNow,
    clockNow,
  );
  return fixed ?? now;
}
