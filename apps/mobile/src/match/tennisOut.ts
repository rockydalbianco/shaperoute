import { COURT_MATCHES_ON } from "./courtOn";
import { keepCourtMatchFor } from "./courtOut";
import { isTennisSport, tennisBelongsToRun, tennisRequest } from "./tennisState";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";
import { untouchedTennis } from "./untouched";

/**
 * At «Save» of the run `key` of `owner`, recorded as `activity` with these
 * fixes (TASK-552 part H2a, ADR-0436): the match of tennis or padel under
 * way of this recording, if any, joins the court matches waiting for their
 * run (courtOut.ts, the same queue as basketball's: sent with
 * PUT /me/court-matches/{key}, a 404 waits an hour, a 422 is dropped) and
 * leaves tennisStore.ts. False when there is none, when it could not be
 * kept (then it stays under way, for the next «Save»), and always while
 * the court matches are off (courtOn.ts).
 */
export function keepTennisMatchOfRun(
  owner: number,
  key: string,
  activity: string | null,
  track: readonly { time_ms: number }[],
  nowMs: number = Date.now(),
  on: boolean = COURT_MATCHES_ON,
): boolean {
  if (!on || !isTennisSport(activity) || track.length === 0) {
    return false;
  }
  const match = loadTennisMatch();
  const first = track[0].time_ms;
  const last = track[track.length - 1].time_ms;
  if (
    match === null ||
    match.sport !== activity ||
    !tennisBelongsToRun(match, first, last, nowMs)
  ) {
    return false;
  }
  if (untouchedTennis(match)) {
    // Never touched: no 0–0 in the season, the run alone (TASK-700).
    saveTennisMatch(null);
    return false;
  }
  const done = keepCourtMatchFor(owner, key, tennisRequest(match, first, last), nowMs);
  if (done) {
    saveTennisMatch(null);
  }
  return done;
}
