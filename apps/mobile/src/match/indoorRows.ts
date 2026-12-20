import { t } from "../i18n";
import { durationText } from "../route/runTime";
import { runDistanceLabel } from "../units/format";
import type { Units } from "../units/units";

/**
 * How «Today» and «Matches» write the distance of a match (TASK-552 part
 * B6b): a match indoors has its metres estimated from the steps, «4.21 km
 * (estimate)», or none, and then its time alone (the user's choice «Sì,
 * solo il tempo»); a match outdoors its kilometres, as before.
 */
export function matchDistanceText(
  match: { distance_m: number; duration_s: number; indoor?: boolean },
  units: Units,
): string {
  if (match.indoor !== true) {
    return runDistanceLabel(match.distance_m, units);
  }
  return match.distance_m > 0
    ? t("{distance} (estimate)", {
        distance: runDistanceLabel(match.distance_m, units),
      })
    : durationText(match.duration_s);
}
