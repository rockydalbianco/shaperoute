import type { LatLon } from "@shaperoute/shared-types";

import { t } from "../i18n";
import { clockText, NO_VALUE } from "./flightUnits";
import { eveningOf, timeLeftText } from "./sun";
import { CIVIL_DUSK_AT, sunsetLineText } from "./SunsetLine";

/**
 * What the «To sunset» widget shows (TASK-622 part B, the user's answers of
 * 2026-12-18): the time left to the sunset, «0:35», and under it «Civil
 * dusk 17:07»; once the sun has set «–» and under it both times. Worked
 * out from the take-off, so the number does not jump along the flight;
 * before the take-off, nothing to count from: «–». No sound, no colour.
 */
export type SunsetBox = { value: string; under?: string };

export function sunsetBox(takeoff: LatLon | null, nowMs: number): SunsetBox {
  if (takeoff === null) {
    return { value: NO_VALUE };
  }
  const { sunsetMs, civilDuskMs } = eveningOf(takeoff, nowMs);
  if (sunsetMs !== null && sunsetMs > nowMs) {
    return {
      value: timeLeftText(nowMs, sunsetMs),
      under:
        civilDuskMs === null
          ? undefined
          : t(CIVIL_DUSK_AT, { time: clockText(civilDuskMs) }),
    };
  }
  return { value: NO_VALUE, under: sunsetLineText(takeoff, nowMs) };
}
