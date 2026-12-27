import type { RunActivity } from "@shaperoute/shared-types";

import { FREE_ROUTE } from "../navigation/freeRun";
import { loadRun, wouldResume } from "../navigation/trackStore";
import { loadSport, recordedAs, runActivityOf } from "../settings/sport";

/**
 * The sport gone (`recordedAs`) of the recording without a route that goes
 * on now, or would with «Start»: opened again by the app after the update, or
 * with «Keep running». Undefined for a new one, also when a file of before is
 * still there but is not gone on with: it has the sport of «Settings».
 */
export function goesOnAs(nowMs: number = Date.now()): RunActivity | undefined {
  const saved = loadRun();
  return wouldResume(saved, FREE_ROUTE, nowMs) === null ? undefined : recordedAs(saved);
}

/** What a recording without a route is of, from its start to «Stop». */
export function freeSportNow(nowMs: number = Date.now()): RunActivity {
  return goesOnAs(nowMs) ?? runActivityOf(loadSport());
}
