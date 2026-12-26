import * as Notifications from "expo-notifications";
import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import { currentOwner, onOwnerChange } from "../account/currentOwner";
import { t } from "../i18n";
import { forgetMatchOfWatchRun } from "../match/forgetMatchOfRun";
import { type KeptList, keptList } from "../storage/keptList";
import type { WatchFile, WatchFiles } from "./watchLink";
import { trackOf } from "./watchRun";
import { decodeWatchTrack, type WatchTrack } from "./watchTrack";

/**
 * The workouts of the Apple Watch waiting on the phone (TASK-370 part B3c2,
 * ADR-0314; the user's choice «Avviso e scheda»): each file the watch sends
 * is kept here, a notification says it is ready, and a card on top of «My
 * activities» shows it until it is saved, at the end of a run of always, or
 * discarded. Kept in a file of the app, so it waits across openings: the
 * app closed with that end on screen loses nothing (TASK-702).
 */

/** The file, in the app's documents, with a copy beside it (keptList). */
export const WATCH_RUNS_FILE = "watch-runs.json";

/** At most this many wait for each account: over them one without a line is
 * let go of first, then the oldest (`withinLimit`). */
export const WATCH_RUNS_KEPT = 10;

/** A workout waiting: the file's JSON as the watch wrote it, read again
 * whenever it is shown, so a file the app no longer reads is left out; with
 * the account signed in when it came (TASK-507), absent for one that came
 * with nobody signed in, and before TASK-507: anyone's. */
type Kept = { id: string; receivedAtMs: number; file: unknown; owner?: number };

export type PendingWatchRun = {
  id: string;
  receivedAtMs: number;
  track: WatchTrack;
  /** Whose it is, as in the file; absent when it is anyone's. */
  owner?: number;
};

function isKept(value: unknown): value is Kept {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const { id, receivedAtMs, file, owner } = value as Record<string, unknown>;
  return (
    typeof id === "string" &&
    typeof receivedAtMs === "number" &&
    (owner === undefined || typeof owner === "number") &&
    decodeWatchTrack(file).ok
  );
}

/** Where the Apple Watch package copies each file it receives, in the
 * app's documents (react-native-watch-connectivity, `didReceiveFile`). */
export const WATCH_FILES_FOLDER = "FilesReceived";

/** A file found in that folder. */
export type WatchFileFound = { name: string; url: string };

/** What the app keeps and how it tells: the tests put their own. */
export type WatchRunDoors = {
  store: KeptList<Kept>;
  /** The file's text; null when it cannot be read. */
  read: (url: string) => string | null;
  remove: (url: string) => void;
  notify: () => Promise<void>;
  now: () => number;
  /** The files left in WATCH_FILES_FOLDER (TASK-585); none when absent. */
  leftovers?: () => WatchFileFound[];
};

export const PHONE_WATCH_RUN_DOORS: WatchRunDoors = {
  store: keptList(WATCH_RUNS_FILE, isKept),
  read(url) {
    try {
      return new File(url).textSync();
    } catch {
      return null;
    }
  },
  remove(url) {
    try {
      new File(url).delete();
    } catch {
      // Gone already: nothing to remove.
    }
  },
  async notify() {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: t("Your activity from the watch is ready"),
          body: t("Open MuW to save it."),
          data: { kind: "watch_run" },
        },
        trigger: null,
      });
    } catch {
      // Not allowed: the card in «My activities» still shows it.
    }
  },
  now: Date.now,
  leftovers() {
    // Wear's own queue is on disk and gives its files again (WearFiles.kt);
    // the Apple Watch package's queue lives only while the app runs.
    if (Platform.OS !== "ios") {
      return [];
    }
    try {
      const folder = new Directory(Paths.document, WATCH_FILES_FOLDER);
      if (!folder.exists) {
        return [];
      }
      return folder
        .list()
        .flatMap((entry) =>
          entry instanceof File ? [{ name: entry.name, url: entry.uri }] : [],
        );
    } catch {
      // Not listed: the next opening tries again.
      return [];
    }
  },
};

const listeners = new Set<() => void>();

function changed(): void {
  for (const listener of listeners) {
    listener();
  }
}

/** Called whenever the workouts waiting change; returns the function that
 * stops. */
// Another account signed in, or none (TASK-507): the card shows its own.
onOwnerChange(changed);

/** Whether `run` is of the account signed in now, or nobody's: another
 * account's waits, hidden, until it signs in again (TASK-507). */
function isMine(run: { owner?: number }): boolean {
  return run.owner === undefined || run.owner === currentOwner();
}

export function subscribeWatchRuns(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function pendingOf({ id, receivedAtMs, file, owner }: Kept): PendingWatchRun[] {
  const read = decodeWatchTrack(file);
  return read.ok
    ? [
        {
          id,
          receivedAtMs,
          track: read.track,
          ...(owner !== undefined ? { owner } : {}),
        },
      ]
    : [];
}

/** The workouts waiting, the newest first. */
export function pendingWatchRuns(
  doors: WatchRunDoors = PHONE_WATCH_RUN_DOORS,
): PendingWatchRun[] {
  return doors.store
    .load()
    .filter(isMine)
    .flatMap(pendingOf)
    .sort((a, b) => b.receivedAtMs - a.receivedAtMs);
}

/** Whether the end of the workout has a line, which «Save» needs: not at the
 * gym, nor with every fix too rough for the phone's recorder. */
function hasLine(run: Kept): boolean {
  const read = decodeWatchTrack(run.file);
  return read.ok && trackOf(read.track).fixes.length >= 2;
}

/**
 * `runs`, the newest first, with at most WATCH_RUNS_KEPT of each account. An
 * opened workout waits until it is saved or discarded, and one without a
 * line cannot be saved yet: those go first, the oldest before, so that they
 * never push out a run nobody has seen (TASK-702 part A2).
 */
function withinLimit(runs: Kept[]): Kept[] {
  const gone = new Set<Kept>();
  for (const owner of new Set(runs.map((run) => run.owner))) {
    const oldestFirst = runs.filter((run) => run.owner === owner).reverse();
    const over = oldestFirst.length - WATCH_RUNS_KEPT;
    if (over > 0) {
      const withLine = new Set(oldestFirst.filter(hasLine));
      const without = oldestFirst.filter((run) => !withLine.has(run));
      [...without, ...withLine].slice(0, over).forEach((run) => gone.add(run));
    }
  }
  return runs.filter((run) => !gone.has(run));
}

/**
 * A file of the watch: a workout is kept and told about, then the file is
 * removed and given back as done. Another file, or one that does not read,
 * is only removed and given back. A workout that could not be kept stays,
 * its file in place and not given back (TASK-585): Wear's queue gives it
 * again at the next opening, and on the iPhone so does the folder
 * (watchLeftovers.ts). The same workout come again, of the same sport and
 * started at the same moment (ADR-0455), takes the place of the one waiting
 * and is not told about twice. True when a workout was kept.
 */
export async function receiveWatchFile(
  file: WatchFile,
  files: Pick<WatchFiles, "done">,
  doors: WatchRunDoors = PHONE_WATCH_RUN_DOORS,
): Promise<boolean> {
  let kept = false;
  let failed = false;
  let again = false;
  if (file.metadata.type === "track") {
    const text = doors.read(file.url);
    let json: unknown = null;
    try {
      json = text === null ? null : JSON.parse(text);
    } catch {
      json = null;
    }
    const read = decodeWatchTrack(json);
    if (read.ok) {
      const owner = currentOwner();
      const came: Kept = {
        id: file.id,
        receivedAtMs: doors.now(),
        file: json,
        ...(owner !== null ? { owner } : {}),
      };
      const sameWorkout = (run: Kept): boolean => {
        if (run.owner !== came.owner) {
          return false;
        }
        const other = decodeWatchTrack(run.file);
        return (
          other.ok &&
          other.track.activity === read.track.activity &&
          other.track.startedAtMs === read.track.startedAtMs
        );
      };
      const waiting = doors.store.load();
      again = waiting.some(sameWorkout);
      const list = waiting.filter((run) => run.id !== file.id && !sameWorkout(run));
      // At most WATCH_RUNS_KEPT of each account: another's are never pushed
      // out by this one's (TASK-507).
      const sorted = [came, ...list].sort((a, b) => b.receivedAtMs - a.receivedAtMs);
      const next = withinLimit(sorted);
      const written = doors.store.save(next);
      failed = !written;
      // Without a line, with the ten places taken by workouts that have one:
      // it is let go of, and nothing says it is ready.
      kept = written && next.includes(came);
    }
  }
  if (failed) {
    return false;
  }
  doors.remove(file.url);
  files.done(file.id);
  if (kept) {
    changed();
    if (!again) {
      await doors.notify();
    }
  }
  return kept;
}

/** Lets go of the workouts waiting, of any account, that `gone` says. */
export function forgetWatchRunsWhere(
  gone: (run: PendingWatchRun) => boolean,
  doors: WatchRunDoors = PHONE_WATCH_RUN_DOORS,
): void {
  const list = doors.store.load();
  const next = list.filter((run) => !pendingOf(run).some(gone));
  if (next.length !== list.length) {
    doors.store.save(next);
    changed();
  }
}

/**
 * Whether `waiting` is the workout `shown` with nothing more in it: what was
 * saved or discarded is all of it. The watch can send a workout again while
 * its end is on screen (ADR-0455), and the copy takes its place under
 * another name; one with more of the line, or more taps, still waits.
 */
function isAllIn(waiting: PendingWatchRun, shown: PendingWatchRun): boolean {
  const [a, b] = [waiting.track, shown.track];
  return (
    a.activity === b.activity &&
    a.startedAtMs === b.startedAtMs &&
    a.fixes.length <= b.fixes.length &&
    (a.matchTaps?.length ?? 0) <= (b.matchTaps?.length ?? 0) &&
    // Without the GPS there is no line to tell them apart.
    (b.fixes.length > 0 || a.endedAtMs <= b.endedAtMs)
  );
}

/** A workout let go of: saved, or discarded (TASK-702). Its match goes with
 * it: after «Save» it has left its file already. */
export function letGoOfWatchRun(
  shown: PendingWatchRun,
  doors: WatchRunDoors = PHONE_WATCH_RUN_DOORS,
): void {
  const { startedAtMs, endedAtMs } = shown.track;
  forgetMatchOfWatchRun([startedAtMs, endedAtMs], doors.now());
  forgetWatchRunsWhere((waiting) => isMine(waiting) && isAllIn(waiting, shown), doors);
}

type Opener = (run: PendingWatchRun) => void;

let opener: Opener | null = null;

/** Where «Open» takes a workout: the app's end of a run (App.tsx). */
export function setWatchRunOpener(open: Opener | null): void {
  opener = open;
}

const openListeners = new Set<() => void>();

/** Called when «Open» shows a workout: a page over the app gets out of the
 * way (TASK-702). Returns the function that stops. */
export function onWatchRunOpened(listener: () => void): () => void {
  openListeners.add(listener);
  return () => {
    openListeners.delete(listener);
  };
}

/** «Open» on the card: the app shows the workout as the end of a run. It
 * goes on waiting until that end is saved or discarded (TASK-702). */
export function openWatchRun(run: PendingWatchRun): void {
  if (opener === null) {
    return;
  }
  opener(run);
  for (const listener of openListeners) {
    listener();
  }
}

/** Lets go of every workout of `owner` waiting: the account is deleted, or
 * its number is now somebody else's (account/phoneOwners.ts, TASK-507). */
export function forgetWatchRunsOf(
  owner: number,
  doors: WatchRunDoors = PHONE_WATCH_RUN_DOORS,
): void {
  const list = doors.store.load();
  const next = list.filter((run) => run.owner !== owner);
  if (next.length !== list.length) {
    doors.store.save(next);
    changed();
  }
}
