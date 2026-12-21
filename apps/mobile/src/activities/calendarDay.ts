import { t } from "../i18n";
import { MONTHS } from "./activityText";

/**
 * «3 Nov 2026», in German «3. Nov. 2026»: a day of a calendar's month
 * (YYYY-MM) as VoiceOver reads it, from one text of the tables instead of
 * words put together by hand (TASK-590 A).
 */
export function calendarDayLabel(day: number, month: string): string {
  const [year, number] = month.split("-").map(Number);
  return t("{day} {month} {year}", {
    day: String(day),
    month: t(MONTHS[number - 1]),
    year: String(year),
  });
}
