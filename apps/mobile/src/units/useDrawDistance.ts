import type { Activity } from "@shaperoute/shared-types";
import { useCallback, useEffect, useState } from "react";

import {
  distanceMOf,
  type DrawDistance,
  type DrawnFor,
  fieldText,
  firstDistance,
  refitDistance,
  startsOnItsOwn,
} from "./drawDistance";
import { useUnits } from "./useUnits";

/** The distance of «Draw», for App.tsx. */
export type DrawDistanceField = {
  /** The field's text, in the app's units ("4.5 mi" with «Miles»,
   * `units/distanceInput`). */
  text: string;
  /** The whole metres a route is asked at; null when the field is not valid. */
  metres: number | null;
  /** What the field writes: typed, −, +, «Use N mi». */
  type: (text: string) => void;
  /** A distance the app chooses by itself, in metres: a «Try», a lake's. */
  choose: (metres: number) => void;
};

/** Who writes the distance of «Draw» when asked from elsewhere. */
const askers = new Set<(metres: number) => void>();

/**
 * A distance for «Draw» chosen elsewhere, in metres (TASK-433 C: «Go to the
 * run · 5.5 km» of a run day of the gym): as a «Try» chooses one, kept
 * within the sport's limits.
 */
export function chooseDrawDistance(metres: number): void {
  for (const ask of askers) {
    ask(metres);
  }
}

/**
 * The distance asked for in «Draw», kept at the root of the app (TASK-182
 * part E, ADR-0149): the text typed, or the metres the app chose, shown in
 * the app's units and following «Settings» at once, whether «Draw» is on the
 * screen or not, and the sport of `activity`.
 */
export function useDrawDistance(activity: Activity): DrawDistanceField {
  const units = useUnits();
  const [distance, setDistance] = useState<DrawDistance>(() =>
    firstDistance({ activity, units }),
  );
  // A sport or units just chosen bring the distance within their limits.
  const [drawnFor, setDrawnFor] = useState<DrawnFor>({ activity, units });
  // A run's 8 km, while a paddle's 2 are in the field.
  const [before, setBefore] = useState<DrawDistance | null>(null);
  if (drawnFor.activity !== activity || drawnFor.units !== units) {
    setDrawnFor({ activity, units });
    setDistance(refitDistance(distance, drawnFor, { activity, units }, before));
    if (startsOnItsOwn(activity) && !startsOnItsOwn(drawnFor.activity)) {
      setBefore(distance);
    }
  }
  const type = useCallback((text: string) => setDistance({ text }), []);
  const choose = useCallback((metres: number) => setDistance({ metres }), []);
  useEffect(() => {
    askers.add(choose);
    return () => {
      askers.delete(choose);
    };
  }, [choose]);
  return {
    text: fieldText(distance, units),
    metres: distanceMOf(distance, activity, units),
    type,
    choose,
  };
}
