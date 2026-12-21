import { lengthLabel, signedLength } from "../body/lengthUnits";
import type { Measure, MeasureMode, MeasureStats } from "../body/measurements";
import { t } from "../i18n";
import type { Units } from "../units/units";

/** The body measurements in words (TASK-624 part B, texts approved by the
 * user on 2026-12-18). «Chest» is already a muscle: each name has its own
 * context, so a language can say «Tour de poitrine» here. */

/** The name of a measurement. */
export function measureName(measure: Measure): string {
  switch (measure) {
    case "waist":
      return t("Waist@@measure");
    case "hips":
      return t("Hips@@measure");
    case "chest":
      return t("Chest@@measure");
    case "arm":
      return t("Arm@@measure");
    case "thigh":
      return t("Thigh@@measure");
  }
}

/** What a measurement's row shows on the right: the latest, and its change
 * from the first once there are two. */
export function measureRowValue(stats: MeasureStats, units: Units): string {
  const value = lengthLabel(stats.latest.cm, units);
  return stats.count < 2 ? value : `${value} · ${signedLength(stats.changeCm, units)}`;
}

/** The row for a screen reader: «Waist, 83 cm, −3 cm since the first». */
export function measureRowLabel(
  measure: Measure,
  stats: MeasureStats,
  units: Units,
): string {
  const value = lengthLabel(stats.latest.cm, units);
  const said =
    stats.count < 2
      ? value
      : t("{value}, {change} since the first", {
          value,
          change: signedLength(stats.changeCm, units),
        });
  return `${measureName(measure)}, ${said}`;
}

/** The big number of a measurement's page in `mode`. */
export function measureBig(
  mode: MeasureMode,
  stats: MeasureStats,
  units: Units,
): string {
  return mode === "length"
    ? lengthLabel(stats.latest.cm, units)
    : signedLength(stats.changeCm, units);
}
