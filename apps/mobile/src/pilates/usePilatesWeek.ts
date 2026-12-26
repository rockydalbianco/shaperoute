import { type StretchWeek, useStretchWeek } from "../stretch/useStretchWeek";

/** The activity a pilates session is saved as (TASK-676 part A). */
export const PILATES = "pilates";

/**
 * The week of pilates (TASK-676 part D2, ADR-0492), for «Today» of the
 * Pilates mode: the week of the stretching home read for the sessions saved
 * as `pilates`, as the one of yoga. Nothing until the API answers, and
 * nothing for whoever is not signed in.
 */
export function usePilatesWeek(
  today: Date,
  fetchFn?: typeof fetch,
): StretchWeek | null {
  return useStretchWeek(today, fetchFn, PILATES);
}
