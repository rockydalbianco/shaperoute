import { t } from "../i18n";
import type { TracklessReason } from "./healthTrackless";

/**
 * Why a workout of Apple Health with no route stays grey, as its row says
 * it (TASK-672 part A2; the texts approved by the user): a sport MuW does
 * not add keeps today's «No route in Apple Health».
 */
export function tracklessReasonText(reason: TracklessReason): string {
  switch (reason) {
    case "metres":
      return t("No distance in Apple Health");
    case "long":
      return t("Longer than 4 hours");
    case "date":
    case "key":
      return t("Can't be added");
    default:
      return t("No route in Apple Health");
  }
}
