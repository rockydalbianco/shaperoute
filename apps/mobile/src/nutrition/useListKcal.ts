import { useSyncExternalStore } from "react";

import type { Activity } from "../api/activities";
import type { BodyProfile } from "../body/bodyProfile";
import { t } from "../i18n";
import { hubActivityKcal } from "./activityEnergy";
import { activityKcalOf } from "./energyEdits";
import { kcalLabel } from "./MealCard";
import { energyEdits, subscribeNutrition } from "./useNutrition";

/**
 * The calories that end the facts of an activity in the private list
 * (TASK-489 part C1, ADR-0397): the ones the day's balance counts for it.
 * «412 kcal» is MuW's estimate from what the list says of the activity;
 * «250 kcal (edited)» the number the user wrote over it in «Nutrition».
 * Kept on this phone: the post of the activity is not touched.
 *
 * None for an activity that counts for nothing.
 */
export function useListKcal(activity: Activity, body: BodyProfile): string | null {
  const edits = useSyncExternalStore(subscribeNutrition, energyEdits, energyEdits);
  if (edits === null) {
    return null;
  }
  const counted = activityKcalOf(edits, activity.id, hubActivityKcal(activity, body));
  if (counted.edited) {
    return `${kcalLabel(counted.kcal)} (${t("edited")})`;
  }
  return counted.kcal > 0 ? kcalLabel(counted.kcal) : null;
}
