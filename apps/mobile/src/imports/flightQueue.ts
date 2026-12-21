import type { ActivityRequest } from "../api/activities";
import { importedRun, type ImportedRun, type ImportProblem } from "./importFile";
import type { FlightFile } from "./pickFlightFiles";

/**
 * «Import several flights» (TASK-642, docs/IMPORTAZIONI.md §3 bis): the
 * files picked, one at a time, each made into a flight of «My activities»
 * as a single IGC is (§3.8), without the form.
 *
 * - Each flight goes as a run without a drawing, with `activity:
 *   "paragliding"`: on the API that is «Only me», never in the Feed
 *   (docs/API.md, «Una corsa senza disegno ha `visibility` `only_me`»). The
 *   pilot changes it flight by flight, as today.
 * - A duplicate is the rule of §3.2: the same first point (`activityKey`),
 *   already kept (the door's `alreadyKept`) or picked twice in this go.
 *   When the API cannot say, the PUT changes nothing anyway: a run already
 *   saved stays as it was (`activities.py`, `save`), and no drawing goes
 *   over the one the pilot chose.
 * - The phone's queue of runs to send (`outbox.ts`) holds 20 for each
 *   account: past OUTBOX_ROOM this one waits for it to go down, and so does
 *   it without network. The API's per-client limit (`access.py`, 30 POSTs a
 *   minute) does not touch it: a flight is a GET and PUTs. A 429 on a PUT
 *   keeps the run waiting in the queue (`activitiesDoor.ts`, `restWaits`):
 *   the flight is added, it is not lost nor counted as not read.
 * - «Stop» stops after the flight under way; the flights added stay, the
 *   copies of the files not read are deleted.
 */

/** Past this many runs of the account waiting on the phone, the next
 * flight waits: room is left for a run recorded meanwhile (MAX_WAITING is
 * 20). */
export const OUTBOX_ROOM = 10;

/** How long the queue waits before looking at the phone's queue again. */
export const WAIT_MS = 5_000;

/** Why a file is not read: a reason of a single import; not an IGC; or
 * the phone that would not read or keep it. */
export type NotReadReason = ImportProblem | "not_igc" | "unreadable" | "not_kept";

export type NotRead = { name: string; reason: NotReadReason };

/** Where the go is: `at` files handled of `total`. */
export type FlightsProgress = {
  at: number;
  total: number;
  added: number;
  same: number;
  notRead: NotRead[];
  /** Waiting for the phone's queue to go down (no network, or slow). */
  waiting: boolean;
};

/** How the go ended: all files handled, «Stop», or the account gone. */
export type FlightsEnd = FlightsProgress & { end: "done" | "stopped" | "signed_out" };

export type FlightQueueDoors = {
  /** Whether the run `id` is already the account's (useActivitiesDoor). */
  alreadyKept: (id: string) => Promise<boolean>;
  /** The runs of the account waiting on the phone, now; null: signed out. */
  waiting: () => number | null;
  /** Keeps the flight on the phone, to send (and its whole flight): false
   * when the phone would not. */
  keep: (run: ImportedRun) => boolean;
  sleep: (ms: number) => Promise<void>;
  /** «Stop» pressed. */
  stopped: () => boolean;
  onProgress: (progress: FlightsProgress) => void;
};

/** A run's request with what it was: the API takes `activity`
 * (`activities.py`, ActivityRequest, «Its drawing may change it later»);
 * the app's type leaves it to the drawing, and `saveActivity` sends the
 * request as it is. */
export type FlightRequest = ActivityRequest & { activity: "paragliding" };

/** `run` as a flight without a drawing: «Only me», paragliding. */
export function asFlight(run: ImportedRun): ImportedRun & { request: FlightRequest } {
  const request: FlightRequest = { ...run.request, activity: "paragliding" };
  return { ...run, request };
}

/** The flights of `files`, one at a time; the summary at the end. */
export async function importFlights(
  files: readonly FlightFile[],
  doors: FlightQueueDoors,
): Promise<FlightsEnd> {
  const progress: FlightsProgress = {
    at: 0,
    total: files.length,
    added: 0,
    same: 0,
    notRead: [],
    waiting: false,
  };
  const tell = () => doors.onProgress({ ...progress, notRead: [...progress.notRead] });
  const ended = (end: FlightsEnd["end"]): FlightsEnd => {
    files.slice(progress.at).forEach((file) => file.drop());
    return { ...progress, notRead: [...progress.notRead], waiting: false, end };
  };
  const seen = new Set<string>();
  tell();
  for (const file of files) {
    if (doors.stopped()) {
      return ended("stopped");
    }
    const notRead = (reason: NotReadReason) =>
      progress.notRead.push({ name: file.name, reason });
    const picked = await file.read();
    progress.at += 1;
    if (picked.kind !== "picked") {
      notRead(picked.kind === "too_big" ? "too_big" : "unreadable");
      tell();
      continue;
    }
    const outcome = importedRun(picked.bytes);
    if (outcome.kind === "problem") {
      notRead(outcome.problem);
      tell();
      continue;
    }
    const { imported } = outcome;
    if (imported.flight === null) {
      notRead("not_igc");
      tell();
      continue;
    }
    if (seen.has(imported.id)) {
      progress.same += 1;
      tell();
      continue;
    }
    seen.add(imported.id);
    if (await doors.alreadyKept(imported.id)) {
      progress.same += 1;
      tell();
      continue;
    }
    // Room in the phone's queue: it goes down as the runs reach the API.
    for (;;) {
      const waiting = doors.waiting();
      if (waiting === null) {
        return ended("signed_out");
      }
      if (waiting < OUTBOX_ROOM) {
        break;
      }
      if (!progress.waiting) {
        progress.waiting = true;
        tell();
      }
      await doors.sleep(WAIT_MS);
      if (doors.stopped()) {
        // Read, not added: it is neither of the counts.
        progress.waiting = false;
        return ended("stopped");
      }
    }
    progress.waiting = false;
    if (doors.keep(asFlight(imported))) {
      progress.added += 1;
    } else {
      notRead("not_kept");
    }
    tell();
  }
  return ended("done");
}
