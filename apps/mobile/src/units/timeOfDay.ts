import { appLanguage } from "../i18n/language";
import type { Language } from "../i18n/languages";

/**
 * How the app writes a time of day (TASK-576, the user's choice of
 * 2026-12-05): in English on a 12-hour clock, «2:05 PM»; in the app's other
 * languages on a 24-hour one, «14:05». Before, half the app wrote «14:05»
 * and half «02:05 PM» in English. Written by hand, not by `Intl`, so every
 * phone writes the same letters.
 */

const two = (value: number): string => String(value).padStart(2, "0");

function twelveHours(language: Language): boolean {
  return language === "en";
}

/** "2:05 PM" in English, "14:05" in the others; "" for a time that is none. */
export function timeOfDay(ms: number, language: Language = appLanguage()): string {
  const at = new Date(ms);
  if (Number.isNaN(at.getTime())) {
    return "";
  }
  const hours = at.getHours();
  if (twelveHours(language)) {
    return `${hours % 12 || 12}:${two(at.getMinutes())} ${hours < 12 ? "AM" : "PM"}`;
  }
  return `${two(hours)}:${two(at.getMinutes())}`;
}

/** "2 PM" in English, "14" in the others: the hour alone, as a forecast's
 * column writes it; "" for a time that is none. */
export function hourOfDay(ms: number, language: Language = appLanguage()): string {
  const at = new Date(ms);
  if (Number.isNaN(at.getTime())) {
    return "";
  }
  const hours = at.getHours();
  return twelveHours(language)
    ? `${hours % 12 || 12} ${hours < 12 ? "AM" : "PM"}`
    : two(hours);
}
