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
 * so the moment is enough. Pages stop at the first run older than the post,
 * or after MOST_PAGES.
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
    const activity = activities.find((one) => msOf(one.started_at) === wanted);
    if (activity !== undefined) {
      return { kind: "found", activity };
    }
    const last = activities[activities.length - 1];
    if (next === null || last === undefined || msOf(last.started_at) < wanted) {
      return { kind: "missing" };
    }
    cursor = next;
  }
  return { kind: "missing" };
}
