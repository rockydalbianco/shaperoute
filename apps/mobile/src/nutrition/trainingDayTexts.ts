import { t } from "../i18n";
import type { DayKind } from "./trainingDay";

/**
 * The words of a training day and a rest day in the diary (TASK-647, the
 * texts the user approved on 2026-12-22), for the line of the day's target
 * and the tap that changes it (part B).
 */

/** «Training day», «Rest day». */
export function dayKindName(kind: DayKind): string {
  return kind === "training" ? t("Training day") : t("Rest day");
}

/** The tap that makes the day the other kind: «Mark as rest day» on a
 * training day, «Mark as training day» on a rest day. */
export function markAsOther(kind: DayKind): string {
  return kind === "training" ? t("Mark as rest day") : t("Mark as training day");
}
