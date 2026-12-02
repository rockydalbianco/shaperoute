import { t } from "../i18n";
import type { RouteProgress, RunNumbers } from "../screens/RunPanel";
import { paceUnit, speedUnit } from "../units/runFormat";
import type { TileKind } from "./tiles";

/**
 * What a tile shows (TASK-528): the same numbers, names and units as the
 * page before the tiles (`RunGrid`), so what VoiceOver reads is the same.
 */

export type TileValue = {
  label: string;
  value: string;
  unit?: string;
  /** What VoiceOver reads: «Avg pace: 5:00 /km». */
  spoken: string;
};

/** Whether the paces are speeds: on a bike and on the water. */
function speeds(numbers: RunNumbers): boolean {
  return numbers.ride || numbers.paddle || numbers.swim;
}

function unitOf(numbers: RunNumbers): string {
  return speeds(numbers) ? speedUnit(numbers.units) : paceUnit(numbers.units);
}

function lastLabel(numbers: RunNumbers): string {
  if (numbers.paddle) {
    return t("Last 500 m");
  }
  if (numbers.swim) {
    return t("Last 100 m");
  }
  return numbers.units === "mi" ? t("Last mi") : t("Last km");
}

/** A tile's name, for «Add» and for VoiceOver's actions. */
export function kindName(kind: TileKind, numbers: RunNumbers): string {
  switch (kind) {
    case "distance":
      return t("Distance");
    case "route":
      return t("Route");
    case "paceNow":
      return speeds(numbers) ? t("Speed now") : t("Pace now");
    case "paceAvg":
      return speeds(numbers) ? t("Avg speed") : t("Avg pace");
    case "time":
      return t("Time");
    case "lastSplit":
      return lastLabel(numbers);
    case "pace500":
      return t("Avg /500 m");
    case "pace100":
      return t("Avg /100 m");
    case "climb":
      return t("Elev. gain");
    case "calories":
      return t("Calories");
    case "heart":
      return t("Heart rate");
  }
}

function said(label: string, value: string, unit?: string): TileValue {
  return {
    label,
    value,
    unit,
    spoken: `${label}: ${value}${unit ? ` ${unit}` : ""}`,
  };
}

/**
 * The tile of `kind` now; null when the run has no such number yet: the
 * route without a route, the heart rate without a watch, the calories of
 * a sport that counts none. Such a tile is not shown, but while editing.
 */
export function tileValue(
  kind: TileKind,
  numbers: RunNumbers,
  bpm: number | null,
  route: RouteProgress | undefined,
): TileValue | null {
  switch (kind) {
    case "distance":
      return {
        label: t("Distance"),
        value: numbers.km,
        unit: numbers.units,
        spoken: t("Distance: {distance} {units}", {
          distance: numbers.km,
          units: numbers.units,
        }),
      };
    case "route":
      return route && numbers.toGo !== null
        ? {
            label: t("Route"),
            value: numbers.toGo,
            unit: numbers.eta ?? undefined,
            spoken: numbers.toGo,
          }
        : null;
    case "paceNow":
    case "paceAvg":
      return said(
        kindName(kind, numbers),
        kind === "paceNow" ? numbers.recent : numbers.average,
        unitOf(numbers),
      );
    case "time":
      return said(t("Time"), numbers.time);
    case "lastSplit":
      // On the water the unit is in the name: beside the number it made
      // the number smaller (TASK-251).
      return said(
        lastLabel(numbers),
        numbers.lastKm,
        numbers.paddle || numbers.swim ? undefined : unitOf(numbers),
      );
    case "pace500":
      return said(t("Avg /500 m"), numbers.pace500);
    case "pace100":
      return said(t("Avg /100 m"), numbers.pace100);
    case "climb":
      return said(t("Elev. gain"), numbers.climb, "m");
    case "calories":
      return numbers.energy === null
        ? null
        : said(t("Calories"), numbers.energy, "kcal");
    case "heart":
      return bpm === null ? null : said(t("Heart rate"), String(bpm), "bpm");
  }
}
