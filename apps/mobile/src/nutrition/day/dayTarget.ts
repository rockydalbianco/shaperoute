import type { DayEnergy } from "../activityEnergy";
import type { LocalDay } from "../localDay";
import type { NutritionSettings } from "../nutritionStore";
import {
  type DayKind,
  dayKindOf,
  dayTargetOf,
  kindByRule,
  trainsBy,
} from "../trainingDay";
import { TRAINING_TARGET_ON } from "../trainingTargetOn";

/** The user's own target on a day, as «Diary» counts it. */
export type DayTarget = {
  /** Its kilocalories; null when the user wrote none. */
  kcal: number | null;
  /** «Training day» or «Rest day» when the user wrote a number for each
   * (TASK-647); null with one number for every day. */
  kind: DayKind | null;
  /** What the day's activities alone make of it. */
  byRule: DayKind;
};

/** The target of `day`: the same rules for the day on screen and for each
 * ring of its week. */
export function targetOn(
  day: LocalDay,
  energy: DayEnergy,
  settings: NutritionSettings,
): DayTarget {
  const { target, trainingTarget, dayKinds } = settings;
  const trains = trainsBy(energy.activities, energy.others);
  const byRule = kindByRule(trains);
  if (!TRAINING_TARGET_ON || target === null || trainingTarget === null) {
    return { kcal: target, kind: null, byRule };
  }
  const kind = dayKindOf(day, trains, dayKinds);
  return { kcal: dayTargetOf(target, trainingTarget, kind), kind, byRule };
}
