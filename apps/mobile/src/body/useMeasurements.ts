import { useSyncExternalStore } from "react";

import type { LocalDay } from "../nutrition/localDay";
import {
  appMeasurements,
  type Measure,
  type Measurements,
  saveMeasurements,
  subscribeMeasurements,
  withMeasures,
  withoutMeasure,
} from "./measurements";

/** The body measurements of the account signed in, and a new render at each
 * change (TASK-624). */
export function useMeasurements(): Measurements {
  return useSyncExternalStore(subscribeMeasurements, appMeasurements);
}

/** Keeps the measurements written on `day`, in centimetres: the form's five
 * boxes at once, each left empty is not given. */
export function writeMeasures(
  day: LocalDay,
  values: Partial<Record<Measure, number>>,
): void {
  saveMeasurements(withMeasures(appMeasurements(), day, values));
}

/** Takes away the `measure` of `day`. */
export function removeMeasure(measure: Measure, day: LocalDay): void {
  saveMeasurements(withoutMeasure(appMeasurements(), measure, day));
}
