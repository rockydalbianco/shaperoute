import type { LatLon } from "@shaperoute/shared-types";

import { t } from "../i18n";
import { clockText, NO_VALUE } from "./flightUnits";
import { eveningOf, timeLeftText } from "./sun";
import { CIVIL_DUSK_AT } from "./SunsetLine";

/**
 * What the «To sunset» widget shows (TASK-622 part B, the user's answers of
 * 2026-12-18): the time left to the sunset, «0:35», and under it «Civil
 * dusk 17:07»; once the sun has set «–» and under it the civil dusk alone
 * (the user's choice of 2026-12-21, on the simulator's photos: both times
 * did not fit a half-width cell). Worked out from the take-off, so the
 * number does not jump along the flight; before the take-off, nothing to
 * count from: «–». No sound, no colour.
 */
export type SunsetBox = { value: string; under?: string };

export function sunsetBox(takeoff: LatLon | null, nowMs: number): SunsetBox {
  if (takeoff === null) {
    return { value: NO_VALUE };
  }
  const { sunsetMs, civilDuskMs } = eveningOf(takeoff, nowMs);
  const under = t(CIVIL_DUSK_AT, {
    time: civilDuskMs === null ? NO_VALUE : clockText(civilDuskMs),
  });
  return { value: timeLeftText(nowMs, sunsetMs), under };
}
