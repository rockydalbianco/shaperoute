import { type Activity, fetchActivities, MAX_ACTIVITIES_PAGE } from "../api/activities";
import type { AccountOutcome } from "../api/accounts";

/** How many pages of «My activities» are looked through at most: the
 * posts one edits are the recent ones (TASK-621 part A). */
export const MOST_PAGES = 6;

type Options = { fetchFn?: typeof fetch; key?: string | null };

export type Found =
  | { kind: "found"; activity: Activity }
  | { kind: "missing" }
  | { kind: "failed"; outcome: Exclude<AccountOutcome<unknown>, { kind: "ok" }> };

function msOf(iso: string): number {
  return new Date(iso).getTime();
}

/**
 * The activity of one's own post in the Feed (TASK-621 part A): the post
 * says when its run started, not the run's key, so «My activities» is read
 * from the latest down to the run that started at that moment. An account
 * keeps one activity per start (an import of one already kept is refused),
 * so the moment is enough; none, or two of the same moment, is «missing»,
 * never a guess. Pages stop at the first run older than the post, or after
 * MOST_PAGES. Read only when «Edit post» is tapped, never with the Feed.
 */
export async function findOwnActivity(
  apiUrl: string,
  token: string,
  startedAt: string,
  options: Options = {},
): Promise<Found> {
  const wanted = msOf(startedAt);
  if (Number.isNaN(wanted)) {
    return { kind: "missing" };
  }
  // The runs that started at that moment, as the pages give them.
  const same: Activity[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MOST_PAGES; page += 1) {
    const outcome = await fetchActivities(apiUrl, token, cursor, {
      ...options,
      limit: MAX_ACTIVITIES_PAGE,
    });
    if (outcome.kind !== "ok") {
      return { kind: "failed", outcome };
    }
    const { activities, next } = outcome.value;
    same.push(...activities.filter((one) => msOf(one.started_at) === wanted));
    const last = activities[activities.length - 1];
    // Past the moment, or no page after: every run of it has been seen.
    if (next === null || last === undefined || msOf(last.started_at) < wanted) {
      break;
    }
    cursor = next;
  }
  // Two runs of the same moment: never the form of the wrong one (the
  // Coordinatore's condition, 2026-12-17).
  return same.length === 1 ? { kind: "found", activity: same[0] } : { kind: "missing" };
}
