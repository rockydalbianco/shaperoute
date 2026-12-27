import type { Activity, RunActivity } from "@shaperoute/shared-types";

import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import type { Sport } from "../settings/sport";
import { isOnWater } from "../swim/water";

/**
 * The sport «Edit & run» needs for a drawing made with `made`, when the one
 * of «Settings» (`now`) cannot draw it: a paddle for one on the water, a run
 * for one on the streets. Null when it can. In MuW for routes only, where the
 * four sports are all there is; else the editor keeps the sport chosen.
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
  return water ? "paddle" : "run";
}
