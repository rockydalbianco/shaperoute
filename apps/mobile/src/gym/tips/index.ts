import type { Language } from "../../i18n/languages";
import { TIPS_DE } from "./de";
import { TIPS_EN } from "./en";
import { TIPS_ES } from "./es";
import { TIPS_FR } from "./fr";
import { TIPS_IT } from "./it";
import type { Tips, TipsTable } from "./types";

export type { Tips, TipsTable } from "./types";

/** The tips of the catalog in each of the app's languages. */
export const TIPS: Readonly<Record<Language, TipsTable>> = {
  en: TIPS_EN,
  it: TIPS_IT,
  de: TIPS_DE,
  fr: TIPS_FR,
  es: TIPS_ES,
};

/**
 * Two tips and an easier way for the exercise `key` in `language`
 * (TASK-636 part B); none for an exercise the user named, or one whose
 * texts are not written yet.
 */
export function tipsOf(key: string, language: Language): Tips | null {
  return TIPS[language][key] ?? null;
}
