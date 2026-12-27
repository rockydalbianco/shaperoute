import type { Activity, RunActivity } from "@shaperoute/shared-types";

import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import { followedAs } from "../routesOnly/followedAs";
import { type Sport, sportOfRun } from "../settings/sport";
import { isOnWater } from "../swim/water";

/**
 * The sport the editor needs for a drawing made with `made`, when the one of
 * «Settings» (`now`) cannot draw it: a paddle for one on the water, its own
 * for one on the streets, a run when it has none here. Null when it can. In
 * MuW for routes only, where the four sports are all there is; else the
 * editor keeps the sport chosen.
 */
export function editedWith(
  made: RunActivity | undefined,
  now: Activity,
  routesOnly: boolean = ROUTES_ONLY,
): Sport | null {
  if (!routesOnly || made === undefined) {
    return null;
  }
  const water = isOnWater(made as Activity);
  if (water === isOnWater(now)) {
    return null;
  }
  if (water) {
    return "paddle";
  }
  const own = followedAs(made as Activity, true);
  return (own == null ? null : sportOfRun(own)) ?? "run";
}

/** The sport an edit brought, and the one it took the place of. */
export type Brought = { before: Sport; brought: Sport };

/** What to keep as an edit brings `wanted` in place of `now`: a second edit
 * in a row keeps the sport of before the first. */
export function bringing(kept: Brought | null, now: Sport, wanted: Sport): Brought {
  return {
    before: kept !== null && kept.brought === now ? kept.before : now,
    brought: wanted,
  };
}

/** The sport to give back when nothing was drawn; null when none was brought,
 * or another was chosen since. */
export function goingBack(kept: Brought | null, now: Sport): Sport | null {
  return kept !== null && kept.brought === now ? kept.before : null;
}
