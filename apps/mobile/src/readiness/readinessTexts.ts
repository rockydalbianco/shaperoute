import { t } from "../i18n";
import type { EasyOnlyKey, Feeling, ReadinessWord, ReasonKey } from "./readinessScore";

/**
 * The words of «Ready today?» (TASK-603 part B2, ADR-0470): what the card
 * and the page say for each key the score gives. Approved by the user with
 * the screens; the fixed sentence was approved on 2026-12-09.
 */

export function wordText(word: ReadinessWord): string {
  switch (word) {
    case "train":
      return t("Ready to train");
    case "easy":
      return t("Go easy today");
    case "rest":
      return t("Rest day");
  }
}

export function reasonText(key: ReasonKey): string {
  switch (key) {
    case "sleep":
      return t("Short night");
    case "sleepWeek":
      return t("Little sleep this week");
    case "load":
      return t("Much more training than usual");
    case "hardDays":
      return t("Hard days in a row");
    case "energy":
      return t("You ate much less than you used");
    case "restingHr":
      return t("Resting heart rate is up");
    case "hrv":
      return t("Heart rate variability is down");
    case "feeling":
      return t("You feel tired");
  }
}

export function easyOnlyText(key: EasyOnlyKey): string {
  switch (key) {
    case "learning":
      return t("MuW is still learning your week: easy sessions only.");
    case "comeback":
      return t("Back after a break: start easy.");
    case "intensity":
      return t("Lots of hard work this week: keep today easy.");
  }
}

export function feelingText(feeling: Feeling): string {
  switch (feeling) {
    case 1:
      return t("Very tired");
    case 2:
      return t("Tired");
    case 3:
      return t("So-so");
    case 4:
      return t("Good");
    case 5:
      return t("Great");
  }
}

/** The line under the word: the two reasons, or that nothing holds back. */
export function reasonsLine(reasons: readonly ReasonKey[]): string {
  return reasons.length === 0
    ? t("Nothing is holding you back.")
    : reasons.map(reasonText).join(" · ");
}

export function fixedSentence(): string {
  return t("A suggestion from your data. Listen to your body.");
}
