import { CONTESTS_ON } from "./contestsOn";

/** The kinds of a contest's notifications, as the API's push.py names them:
 * contest_open, contest_last_days, contest_results, contest_won. */
const CONTEST_KIND = /^contest_/;

/**
 * The lines of the bell as the app shows them (TASK-578): while contests
 * are off (`contestsOn.ts`) those of a contest are left out, because the API
 * keeps a line 90 days and there is nothing left for them to open.
 */
export function withoutContestLines<T extends { kind: string }>(
  lines: readonly T[],
): T[] {
  return CONTESTS_ON
    ? [...lines]
    : lines.filter((line) => !CONTEST_KIND.test(line.kind));
}
