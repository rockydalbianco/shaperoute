import { distanceText, distanceUnit } from "../air/flightUnits";
import { sportName } from "../activities/calendarText";
import type { AccountOutcome } from "../api/accounts";
import {
  type ActivitiesPage,
  type Activity,
  fetchActivities,
  MAX_ACTIVITIES_PAGE,
} from "../api/activities";
import type { Units } from "../units/units";
import type { DoneItem } from "./calendarEvents";

/**
 * The activities done, as the calendar writes them (TASK-635, ADR-0482):
 * read from GET /me/activities, the route «My activities» reads already,
 * every sport in it. Nothing new is asked of the server.
 */

/** The most pages read: 5000 activities, as the flight logbook's. */
export const MAX_PAGES = 100;

type Done = Pick<
  Activity,
  "id" | "started_at" | "distance_m" | "duration_s" | "activity"
>;

/** An activity as an event's texts: the sport's name in the app's language
 * and, when it went somewhere, its distance in the app's units. Null for
 * one whose start cannot be read. */
export function doneItemOf(activity: Done, units: Units): DoneItem | null {
  const startedMs = Date.parse(activity.started_at);
  if (!Number.isFinite(startedMs)) {
    return null;
  }
  const metres = activity.distance_m;
  return {
    id: activity.id,
    startedMs,
    durationS: activity.duration_s,
    title: sportName(activity.activity ?? "run"),
    notes:
      metres > 0 ? `${distanceText(metres, units)} ${distanceUnit(metres, units)}` : "",
  };
}

export type DoneAsk = {
  baseUrl: string;
  token: string;
  units: Units;
  /** When «Add to calendar» was turned on. */
  sinceMs: number;
  /** Whether the whole history is wanted. */
  history: boolean;
  fetchFn?: typeof fetch;
  maxPages?: number;
  /** A page of the activities; the tests put their own. */
  page?: (cursor: string | null) => Promise<AccountOutcome<ActivitiesPage>>;
};

/**
 * The activities to write, the newest first as the API lists them. Without
 * the history the reading stops at the first page that reaches back before
 * the switch. Null when a page did not come: a list cut short by the
 * network must never be taken for the whole, or the events of the missing
 * activities would be taken away.
 */
export async function readDone(ask: DoneAsk): Promise<DoneItem[] | null> {
  const page =
    ask.page ??
    ((cursor: string | null) =>
      fetchActivities(ask.baseUrl, ask.token, cursor, {
        limit: MAX_ACTIVITIES_PAGE,
        fetchFn: ask.fetchFn,
      }));
  const items: DoneItem[] = [];
  let cursor: string | null = null;
  for (let read = 0; read < (ask.maxPages ?? MAX_PAGES); read += 1) {
    const outcome = await page(cursor);
    if (outcome.kind !== "ok") {
      return null;
    }
    let reachedBack = false;
    for (const activity of outcome.value.activities) {
      const item = doneItemOf(activity, ask.units);
      if (item === null) {
        continue;
      }
      items.push(item);
      reachedBack = reachedBack || item.startedMs < ask.sinceMs;
    }
    cursor = outcome.value.next;
    if (cursor === null || (!ask.history && reachedBack)) {
      break;
    }
  }
  return items;
}
