import { t } from "../i18n";
import { dayTitle } from "../messages/messageTime";
import {
  type LastSession,
  type StretchWeek,
  useStretchWeek,
} from "../stretch/useStretchWeek";

/** The activity a yoga session is saved as (TASK-531 part B1). */
export const YOGA = "yoga";

/**
 * The week of yoga (TASK-531 part B3, ADR-0426), for «Today» of the Yoga
 * mode: the week of the stretching home (`stretch/useStretchWeek.ts`) read
 * for the sessions saved as `yoga`, with the last of them. Nothing until
 * the API answers, and nothing for whoever is not signed in.
 */
export function useYogaWeek(today: Date, fetchFn?: typeof fetch): StretchWeek | null {
  return useStretchWeek(today, fetchFn, YOGA);
}

/** «Yesterday · 10 min»: the day of the last session and how long it was,
 * a minute at least. */
export function lastSessionLine(last: LastSession, now: Date): string {
  const minutes = Math.max(1, Math.round(last.seconds / 60));
  return `${dayTitle(last.startedAt, now)} · ${t("{minutes} min", { minutes })}`;
}
