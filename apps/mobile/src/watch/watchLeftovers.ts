import type { WatchFiles } from "./watchLink";
import {
  PHONE_WATCH_RUN_DOORS,
  receiveWatchFile,
  type WatchRunDoors,
} from "./watchRuns";

/**
 * The files of the Apple Watch left on the iPhone (TASK-585, ADR-0455). The
 * package copies each workout the watch sends into the app's documents and
 * queues it only while the app runs: one that came with the app in the
 * background and closed before anyone listened, or one that could not be
 * kept, stays in the folder with nobody to read it. At each opening they are
 * received again, as if they had just come; on Android the doors list none.
 */

/** The name the watch gives a workout's file (PhoneLink.swift). */
const WORKOUT_FILE = /^workout-\d+\.json$/;

/** Each workout file left is received; returns how many were kept. */
export async function receiveLeftovers(
  files: Pick<WatchFiles, "done">,
  doors: WatchRunDoors = PHONE_WATCH_RUN_DOORS,
): Promise<number> {
  let kept = 0;
  for (const { name, url } of doors.leftovers?.() ?? []) {
    if (!WORKOUT_FILE.test(name)) {
      continue;
    }
    const file = { id: `left-${name}`, url, metadata: { type: "track" } };
    if (await receiveWatchFile(file, files, doors)) {
      kept += 1;
    }
  }
  return kept;
}
