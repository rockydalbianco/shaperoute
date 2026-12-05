import type { LatLon } from "@shaperoute/shared-types";
import { useCallback, useState } from "react";

import { decimal } from "../i18n";
import { metresBetween } from "../map/coordinates";
import { inUnits } from "../units/format";
import { appUnits, type Units } from "../units/units";

/**
 * The ruler of «Draw on the map» (TASK-347 part E4, the user's choice of
 * 2026-12-04): with «Measure», two taps on the map and the distance between
 * them as the crow flies, written by the line; a third tap starts again.
 * It never changes the drawing, nor «Undo».
 */

/** The points tapped: none, one, or the two ends of the line. */
export type RulerPoints = readonly LatLon[];

/** The ruler as the map shows it: its points, and the distance written by
 * the line once both ends are there. */
export type RulerOnMap = { points: LatLon[]; label: string | null };

/** A tap with «Measure»: the first or second end, or after two a new
 * first end. */
export function measuredWith(points: RulerPoints, point: LatLon): LatLon[] {
  return points.length >= 2 ? [point] : [...points, point];
}

/** How far apart the two ends are, as the crow flies; none before both. */
export function rulerMetres(points: RulerPoints): number | null {
  return points.length < 2 ? null : metresBetween(points[0], points[1]);
}

/** "0.35 km", "4.2 km", "12.6 mi": two decimals under one unit, where one
 * would read 0.0 a few steps apart, one from there; the comma where the
 * app's language writes one. */
export function rulerLabel(metres: number, units: Units = appUnits()): string {
  const amount = inUnits(metres, units);
  return `${decimal(amount, amount < 1 ? 2 : 1)} ${units}`;
}

/** What the map draws of the ruler; none with no point. */
export function rulerOnMap(
  points: RulerPoints,
  units: Units = appUnits(),
): RulerOnMap | null {
  if (points.length === 0) {
    return null;
  }
  const metres = rulerMetres(points);
  return {
    points: [...points],
    label: metres === null ? null : rulerLabel(metres, units),
  };
}

export type RulerState = {
  points: RulerPoints;
  /** A tap on the map with «Measure». */
  tap: (point: LatLon) => void;
  /** The ruler off the map: another tool, or the screen closed. */
  clear: () => void;
};

export function useRuler(): RulerState {
  const [points, setPoints] = useState<RulerPoints>(NO_POINTS);
  const tap = useCallback(
    (point: LatLon) => setPoints((now) => measuredWith(now, point)),
    [],
  );
  const clear = useCallback(() => setPoints(NO_POINTS), []);
  return { points, tap, clear };
}

const NO_POINTS: RulerPoints = [];
