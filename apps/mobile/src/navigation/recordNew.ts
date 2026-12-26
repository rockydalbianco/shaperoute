import type { RunActivity } from "@shaperoute/shared-types";
import { clearsPhoneRun } from "../watch/watchRunEnd";

/**
 * The screen «Record» of something new opens (TASK-700): the recording,
 * unless the end of a run of the phone is not saved yet (its card left by
 * «Sign up or log in», by the tab bar). That end shows first: a new
 * recording would go on with its track, and a new match open on its score;
 * after «Save», «Discard» or «Done» «Record» starts anew. The end of a
 * workout of the watch is never in the phone's file, and does not stop it.
 */
export function screenForRecord(
  finished: { sport?: RunActivity } | null,
  freeFinished: { sport?: RunActivity } | null,
): "run" | "finish" | "runFinish" {
  if (finished !== null && clearsPhoneRun(finished)) {
    return "finish";
  }
  if (freeFinished !== null && clearsPhoneRun(freeFinished)) {
    return "runFinish";
  }
  return "run";
}
