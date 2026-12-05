import type { RunActivity } from "@shaperoute/shared-types";

/**
 * Whether «Save» or «Discard» at the end of a run lets the file of the
 * phone's run go (TASK-533 part F1b). A run of the phone is that file: it
 * goes. A workout of the Apple Watch, opened from its card, never was in
 * it: the file may hold a run of the phone not saved yet, which stays for
 * its own end. Pure: the end on screen in, the answer out.
 */
export function clearsPhoneRun(shown: { sport?: RunActivity } | null): boolean {
  // Only a workout of the watch has the sport it came with.
  return shown?.sport === undefined;
}
