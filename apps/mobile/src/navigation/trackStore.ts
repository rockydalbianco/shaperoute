import {
  ACTIVITIES,
  type Activity,
  type Direction,
  type LatLon,
  type Stretch,
  type Walk,
} from "@shaperoute/shared-types";
import { Directory, File, Paths } from "expo-file-system";
import { AppState, type AppStateStatus } from "react-native";

import { currentOwner } from "../account/currentOwner";
import {
  FULL_EVERY_LINES,
  JOURNAL_FILE,
  journalBase,
  journalLine,
  replayJournal,
} from "./runJournal";
import {
  addFix,
  continueTrack,
  emptyTrack,
  holdTrack,
  leaveTrack,
  openPause,
  type Pause,
  pauseTrack,
  penDownTrack,
  penUpTrack,
  resumeTrack,
  type Track,
  type TrackFix,
} from "./trackRecorder";

/**
 * The run in progress, kept in a file of the app's documents (TASK-112,
 * ADR-0091): it is still there after the app is closed, and it never
 * leaves the phone. One run at a time: a new one replaces the last.
 *
 * With the app behind another the file is not written whole at each fix
 * (TASK-496, an addition to ADR-0264): the new fixes go to a journal beside
 * it (`runJournal`), and the run is the file with the journal after it.
 *
 * The whole file is written beside it first and then moved over it (TASK-496
 * part C): iOS closing MuW in the middle of a write leaves the last whole
 * file, not half of one.
 */

export const RUN_FILE = "current-run.json";
/** Where the whole run is written before it takes the file's place. */
export const NEW_RUN_FILE = `${RUN_FILE}.new`;
/** The file is written at most this often with the app in front, and when
 * the run ends. Behind another app each fix is written at once (TASK-304),
 * to the journal (TASK-496). */
export const SAVE_EVERY_MS = 15_000;
/** A run stopped less than this ago goes on when the same route starts again. */
export const RESUME_WITHIN_MS = 30 * 60_000;
/** A run the app was closed during, less than this ago, opens again with the
 * app, paused (TASK-272, ADR-0240): long enough for a run gone on without
 * the app, short enough that yesterday's run is not one in progress. */
export const REOPEN_WITHIN_MS = 2 * 60 * 60_000;
/** With the app behind another, or the phone locked, no fix for this long
 * is a pause of the phone's (TASK-255, ADR-0219): a shorter absence joins
 * the line, its time counted, as if the app had stayed. Ten minutes, the
 * user's choice (TASK-304, ADR-0264, in place of ADR-0219's 60 seconds): a
 * photo taken running, with iOS freezing or closing MuW meanwhile, is still
 * the run. The straight line is never longer than the way run. */
export const AWAY_AFTER_MS = 10 * 60_000;

/** "running" in the file means the app was closed during the run. */
export type RunStatus = "running" | "stopped" | "arrived";

export type SavedRun = {
  version: 1;
  /** The planned route the run follows. */
  route: LatLon[];
  /** How much that route looks like its shape (RouteResult.similarity):
   * the score needs it (ADR-0090). Absent in a file older than TASK-113. */
  similarity?: number;
  /** The route's walks, for a word with the pen up (TASK-198): the score
   * leaves them out. Absent for any other route, and before TASK-198. */
  walks?: Walk[];
  /** What the route is for, when it is not a run's (TASK-251): the end of
   * a run on the water writes a paddler's pace. Absent for a run, and
   * before TASK-251. */
  activity?: Activity;
  /** How far the route's shape is turned (RouteResult.rotation_deg,
   * TASK-232): the run saved and its post show the drawing turned back.
   * Absent for a route north up, and before TASK-232 part C. */
  rotation_deg?: number;
  /** The route's directions, for the voice (TASK-272): a run the app was
   * closed during opens again with its turns. Absent for a route without
   * them, a run without a route, and before TASK-272. */
  directions?: Direction[];
  /** The route's word, for the voice of a word with the pen up (TASK-272).
   * Absent for any other route, and before TASK-272. */
  word?: string;
  /** The route's stretches with the bike on foot (TASK-272). Absent for any
   * other route, and before TASK-272. */
  on_foot?: Stretch[];
  /** The account signed in when the run began (TASK-507, ADR-0406): only
   * that account sees it again; another account's run is set aside, whole,
   * until that account signs in. Absent for a run begun with nobody signed
   * in, and before TASK-507: anyone's, as before. In the whole file only,
   * never in a line of the journal. */
  owner?: number;
  track: Track;
  status: RunStatus;
};

function runFile(): File {
  return new File(Paths.document, RUN_FILE);
}

function journalFile(): File {
  return new File(Paths.document, JOURNAL_FILE);
}

function newRunFile(): File {
  return new File(Paths.document, NEW_RUN_FILE);
}

/** Whether this phone's files can be moved: a file system without it (some
 * stand-ins in the tests) writes the run file in place, as before part C. */
function moves(file: File): boolean {
  return typeof file.moveSync === "function";
}

/** Writes `text` as the run file: beside it, then moved over it, so a write
 * cut short never leaves half a file. Throws when the phone refuses. */
function writeRunFile(text: string): void {
  const file = runFile();
  const next = newRunFile();
  if (!moves(next)) {
    file.create({ overwrite: true });
    file.write(text);
    return;
  }
  next.create({ overwrite: true });
  next.write(text);
  next.moveSync(file, { overwrite: true });
}

/** A whole run left beside the file, by a move iOS cut short: it is newer
 * than the file, so it takes its place. One whose write was cut short does
 * not read as a run, and goes. */
function settleNewRun(): void {
  try {
    const next = newRunFile();
    if (!next.exists) {
      return;
    }
    let whole = false;
    try {
      whole = isSavedRun(JSON.parse(next.textSync()));
    } catch {
      whole = false;
    }
    if (whole && moves(next)) {
      next.moveSync(runFile(), { overwrite: true });
    } else {
      next.delete();
    }
  } catch {
    // The phone refuses: the run file is read as it is.
  }
}

/** Moves the text of `from` to `to`, `to` written first: a move cut short
 * leaves both, never neither. False when the phone refuses. */
function moveText(from: File, to: File): boolean {
  try {
    if (!from.exists) {
      return true;
    }
    to.create({ overwrite: true });
    to.write(from.textSync());
    from.delete();
    return true;
  } catch {
    return false;
  }
}

/** The owner written in the run file, null for none or anyone's. */
function ownerInFile(): number | null {
  try {
    const file = runFile();
    if (!file.exists) {
      return null;
    }
    const data: unknown = JSON.parse(file.textSync());
    const owner = isSavedRun(data) ? data.owner : undefined;
    return owner === undefined ? null : owner;
  } catch {
    return null;
  }
}

/** Whether the run file holds nothing a run is made of: a run of nobody's
 * that ended with less than a line (a start taken back at once, TASK-252),
 * which the app never shows, nor scores, nor opens again. Such a file does
 * not keep an account's own run set aside from coming back (TASK-507). A
 * run under way is never this: its status is "running". */
function slotHoldsNothing(): boolean {
  try {
    const file = runFile();
    if (!file.exists) {
      return true;
    }
    const data: unknown = JSON.parse(file.textSync());
    return (
      isSavedRun(data) &&
      data.owner === undefined &&
      data.status !== "running" &&
      data.track.fixes.length < 2
    );
  } catch {
    return false;
  }
}

/** At most this many runs of one account set aside: far more than a
 * phone shared by a few people ever holds. */
const MAX_ASIDE = 100;

/** The file of the `n`th run of `owner` set aside, and its journal:
 * «current-run.12.json», then «current-run.12-2.json»… (TASK-507). */
function asideFiles(owner: number, n: number): { run: File; journal: File } {
  const names = asideNames(owner, n);
  return {
    run: new File(Paths.document, names.run),
    journal: new File(Paths.document, names.journal),
  };
}

/** The names of those two files. */
function asideNames(owner: number, n: number): { run: string; journal: string } {
  const tag = n === 1 ? `${owner}` : `${owner}-${n}`;
  return {
    run: RUN_FILE.replace(/\.json$/, `.${tag}.json`),
    journal: JOURNAL_FILE.replace(/\.journal$/, `.${tag}.journal`),
  };
}

/** The names in the phone's documents folder, read in one call (TASK-536):
 * a file made and asked for each of the `MAX_ASIDE` names held the app's
 * first render for ~0.16 s each time the run file was read. Null when the
 * folder does not list: each file is then asked for on its own, as before. */
function documentNames(): ReadonlySet<string> | null {
  try {
    return new Set(new Directory(Paths.document).list().map((item) => item.name));
  } catch {
    return null;
  }
}

/** The lowest number from 1 to `MAX_ASIDE` for which `wanted` says yes of
 * `owner`'s two names, or null. From the folder's names when they read,
 * else asking the phone for each file. */
function firstAside(
  owner: number,
  wanted: (run: boolean, journal: boolean) => boolean,
): number | null {
  const names = documentNames();
  for (let n = 1; n <= MAX_ASIDE; n += 1) {
    if (names !== null) {
      const each = asideNames(owner, n);
      if (wanted(names.has(each.run), names.has(each.journal))) {
        return n;
      }
    } else {
      const aside = asideFiles(owner, n);
      if (wanted(aside.run.exists, aside.journal.exists)) {
        return n;
      }
    }
  }
  return null;
}

/**
 * The run file for the account signed in now (TASK-507, the user's choice
 * «Nascosta finché rientra»): a run of another account in it is set aside,
 * file and journal as they are, under a name of its own
 * («current-run.<number>.json» and its journal, then «-2», «-3»…); this
 * account's own, set aside earlier, comes back when the file has none.
 * Nothing is ever written over or deleted here, and a run of nobody's
 * (before TASK-507, or begun signed out) stays for anyone.
 */
function takeRunSlot(): void {
  settleNewRun();
  try {
    moveRuns();
  } catch {
    // The phone refuses: the run file is read as it is.
  }
}

function moveRuns(): void {
  const who = currentOwner();
  const there = ownerInFile();
  if (there !== null && there !== who) {
    // The first number with neither file: nothing is written over.
    const free = firstAside(there, (run, journal) => !run && !journal);
    if (free !== null) {
      const aside = asideFiles(there, free);
      // The journal first: a file without its journal would lose its end.
      if (moveText(journalFile(), aside.journal) && moveText(runFile(), aside.run)) {
        journalEmptied = true;
      }
    }
  }
  if (who === null || !slotHoldsNothing()) {
    return;
  }
  // The lowest number of this account's own comes back.
  const own = firstAside(who, (run) => run);
  if (own === null) {
    return;
  }
  const aside = asideFiles(who, own);
  if (moveText(aside.journal, journalFile())) {
    moveText(aside.run, runFile());
  }
}

/** Whether the journal holds nothing of a file older than the one there
 * is: false once the phone refused to empty it, until it does. */
let journalEmptied = true;

/** Empties the journal: the file just written holds all of it. */
function emptyJournal(): void {
  try {
    const journal = journalFile();
    if (journal.exists) {
      journal.delete();
    }
    journalEmptied = true;
  } catch {
    journalEmptied = false;
  }
}

/** Adds `line` to the journal, the `first` one after a whole file to a new
 * journal; false when the phone refuses. */
function addToJournal(line: string, first: boolean): boolean {
  try {
    const journal = journalFile();
    if (first && !journal.exists) {
      journal.create();
    }
    journal.write(line, { append: true });
    return true;
  } catch {
    return false;
  }
}

/** Writes the run, whole; false when the phone refuses (full, no access).
 * The journal starts again: what it held is in the file now. */
export function saveRun(run: SavedRun): boolean {
  try {
    writeRunFile(JSON.stringify(run));
  } catch {
    return false;
  }
  emptyJournal();
  return true;
}

/** `run` with what the journal holds after it (TASK-496). A journal that
 * cannot be read leaves the run as the file has it. */
function withJournal(run: SavedRun): SavedRun {
  if (run.status !== "running") {
    return run;
  }
  try {
    const journal = journalFile();
    if (!journal.exists) {
      return run;
    }
    const track = replayJournal(run.track, journal.textSync(), {
      fix: isFix,
      pause: isPause,
    });
    return track === run.track ? run : { ...run, track };
  } catch {
    return run;
  }
}

/** The run «Keep running» was tapped on (TASK-700), by its first and last
 * fix: the next start goes on with it, however long it was stopped. Once:
 * the next start takes it away, and so do the end of a recording and a
 * file cleared («Discard»), so a start that never came (the position
 * refused) leaves nothing for a later recording to go on with. */
let goOnWith: { firstMs: number; lastMs: number } | null = null;

/** «Keep running» on the end of a run (TASK-700): `run`, the one on the
 * card, goes on at the next start, the time stopped a pause, even past
 * RESUME_WITHIN_MS. Not the one in the file any more (another recording
 * took its place), it is written back first. A new «Start» does not call
 * it, and starts anew after that long. */
export function goOnNextStart(run?: SavedRun): void {
  const saved = loadRun();
  if (run !== undefined && !sameEnds(saved, run)) {
    saveRun(run);
  }
  const fixes = (run ?? saved)?.track.fixes ?? [];
  goOnWith =
    fixes.length < 2
      ? null
      : { firstMs: fixes[0].timeMs, lastMs: fixes[fixes.length - 1].timeMs };
}

/** Whether `a` and `b` are the same recording, by their first and last fix. */
function sameEnds(a: SavedRun | null, b: SavedRun): boolean {
  const one = a?.track.fixes ?? [];
  const two = b.track.fixes;
  return (
    one.length > 0 &&
    one.length === two.length &&
    one[0].timeMs === two[0].timeMs &&
    one[one.length - 1].timeMs === two[two.length - 1].timeMs
  );
}

/** Whether «Keep running» was tapped on `saved`. */
function goesOn(saved: SavedRun): boolean {
  const { fixes } = saved.track;
  return (
    goOnWith !== null &&
    fixes.length > 1 &&
    fixes[0].timeMs === goOnWith.firstMs &&
    fixes[fixes.length - 1].timeMs === goOnWith.lastMs
  );
}

/** The run in the file, with the journal's lines after it, or null when
 * there is none or it cannot be read. */
export function loadRun(): SavedRun | null {
  takeRunSlot();
  try {
    const file = runFile();
    if (!file.exists) {
      return null;
    }
    const data: unknown = JSON.parse(file.textSync());
    return isSavedRun(data) ? withJournal(data) : null;
  } catch {
    return null;
  }
}

export function clearRun(): void {
  goOnWith = null;
  try {
    for (const file of [newRunFile(), runFile()]) {
      if (file.exists) {
        file.delete();
      }
    }
  } catch {
    // Nothing to clear is as good as cleared.
  }
  emptyJournal();
}

function isLatLon(value: unknown): value is LatLon {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  );
}

function isFix(value: unknown): value is TrackFix {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const fix = value as Record<string, unknown>;
  return (
    isLatLon(fix.point) &&
    typeof fix.timeMs === "number" &&
    (fix.accuracyM === null || typeof fix.accuracyM === "number") &&
    (fix.altitudeM === undefined ||
      fix.altitudeM === null ||
      typeof fix.altitudeM === "number") &&
    (fix.gap === undefined || fix.gap === true)
  );
}

function isPause(value: unknown): value is Pause {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const pause = value as Record<string, unknown>;
  return (
    typeof pause.fromMs === "number" &&
    (pause.toMs === null || typeof pause.toMs === "number") &&
    (pause.auto === undefined || pause.auto === true) &&
    (pause.pen === undefined || pause.pen === true) &&
    (pause.away === undefined || pause.away === true)
  );
}

function isWalk(value: unknown): value is Walk {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((index) => Number.isInteger(index))
  );
}

/** What the navigator reads of a direction: where it is, and the turn. */
function isDirection(value: unknown): value is Direction {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const direction = value as Record<string, unknown>;
  return (
    isLatLon(direction.point) &&
    typeof direction.distance_m === "number" &&
    typeof direction.turn === "string" &&
    typeof direction.angle_deg === "number"
  );
}

function isSavedRun(value: unknown): value is SavedRun {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const run = value as Record<string, unknown>;
  const track = run.track as Record<string, unknown> | null | undefined;
  return (
    run.version === 1 &&
    Array.isArray(run.route) &&
    run.route.every(isLatLon) &&
    (run.similarity === undefined || typeof run.similarity === "number") &&
    (run.walks === undefined ||
      (Array.isArray(run.walks) && run.walks.every(isWalk))) &&
    (run.activity === undefined ||
      (ACTIVITIES as readonly unknown[]).includes(run.activity)) &&
    (run.rotation_deg === undefined || typeof run.rotation_deg === "number") &&
    (run.directions === undefined ||
      (Array.isArray(run.directions) && run.directions.every(isDirection))) &&
    (run.word === undefined || typeof run.word === "string") &&
    (run.on_foot === undefined ||
      (Array.isArray(run.on_foot) && run.on_foot.every(isWalk))) &&
    (run.owner === undefined || typeof run.owner === "number") &&
    (run.status === "running" ||
      run.status === "stopped" ||
      run.status === "arrived") &&
    typeof track === "object" &&
    track !== null &&
    typeof track.distanceM === "number" &&
    Array.isArray(track.fixes) &&
    track.fixes.every(isFix) &&
    // Absent in a file older than TASK-169.
    (track.pauses === undefined ||
      (Array.isArray(track.pauses) && track.pauses.every(isPause)))
  );
}

function sameRoute(a: LatLon[], b: LatLon[]): boolean {
  return (
    a.length === b.length &&
    a.every(([lat, lon], i) => lat === b[i][0] && lon === b[i][1])
  );
}

/** The saved track when it is an unfinished run of `route`, stopped lately
 * or with «Keep running» tapped on it (TASK-700): it goes on from `nowMs`,
 * and the time in between is a pause (TASK-169). */
function resumable(
  saved: SavedRun | null,
  route: LatLon[],
  nowMs: number,
): Track | null {
  if (saved === null || saved.status === "arrived" || !sameRoute(saved.route, route)) {
    return null;
  }
  // One fix alone is no run to go on with (TASK-252): a start taken back
  // at once would become the first point of the next run, wherever it is.
  if (saved.track.fixes.length < 2) {
    return null;
  }
  const last = saved.track.fixes[saved.track.fixes.length - 1];
  // «Keep running» goes on whatever the time stopped (TASK-700).
  if (nowMs - last.timeMs > RESUME_WITHIN_MS && !goesOn(saved)) {
    return null;
  }
  return continueTrack(saved.track, nowMs);
}

/** A run the app was closed during, taken up again: its track, and since
 * when the app was away when the run goes on at once. */
type Reopened = { track: Track; awayFromMs: number | null };

/** The saved track when the app was closed during a run of `route`. Its
 * last fix no more than AWAY_AFTER_MS before `nowMs`, it goes on at once,
 * as after any absence of the app (TASK-304, ADR-0264): the next fix joins
 * the line, its time counted, unless it comes later than that. Older, it
 * goes on paused, the time since its last fix a pause that «Resume» ends
 * (TASK-272, ADR-0240). Whether it opens again at all is for the app to
 * judge as it opens (`interruptedRun`): a run it does not open again shows
 * on its end screen, which leaves the file only by «Save», «Discard» or
 * «Done». */
function reopened(
  saved: SavedRun | null,
  route: LatLon[],
  nowMs: number,
): Reopened | null {
  if (
    saved === null ||
    saved.status !== "running" ||
    !sameRoute(saved.route, route) ||
    // As in `resumable`: one fix alone is no run (TASK-252).
    saved.track.fixes.length < 2
  ) {
    return null;
  }
  const last = saved.track.fixes[saved.track.fixes.length - 1];
  // A pause of the app away is open only once an absence was found too
  // long: then it is no longer a short one.
  if (nowMs - last.timeMs <= AWAY_AFTER_MS && openPause(saved.track)?.away !== true) {
    return { track: saved.track, awayFromMs: last.timeMs };
  }
  return { track: holdTrack(saved.track), awayFromMs: null };
}

/**
 * The run in the file when the app was closed during it, its last fix less
 * than REOPEN_WITHIN_MS before `nowMs` (TASK-272, ADR-0240): the app opens
 * it again, paused, along its route or without one. Null for a run stopped
 * or arrived, one with less than a line, one older (its end screen shows
 * it, to be saved), and a run of a route with nothing for its end (no
 * similarity, before TASK-113).
 */
export function interruptedRun(saved: SavedRun | null, nowMs: number): SavedRun | null {
  if (
    saved === null ||
    saved.status !== "running" ||
    saved.track.fixes.length < 2 ||
    (saved.route.length > 0 && saved.similarity === undefined)
  ) {
    return null;
  }
  const last = saved.track.fixes[saved.track.fixes.length - 1];
  return nowMs - last.timeMs <= REOPEN_WITHIN_MS ? saved : null;
}

/** What the voice needs to follow a route again (TASK-272): kept with the
 * track, so a run the app was closed during opens with its turns, the
 * letters of its word and its stretches with the bike on foot. */
export type FollowedRoute = {
  directions?: readonly Direction[];
  word?: string | null;
  onFoot?: readonly Stretch[];
};

export type RunRecorder = {
  /** A fix from the GPS; `arrived` when the navigator says the run is over. */
  onFix(fix: TrackFix, arrived: boolean): void;
  /** The run waits from `nowMs` (TASK-169): by the runner's hand, or `auto`
   * when the runner stands still. Until it goes on, time does not count. */
  pause(nowMs: number, auto?: boolean): void;
  /** The run goes on from `nowMs`. */
  resume(nowMs: number): void;
  /** The pen is lifted at the end of a letter (TASK-198): the run waits
   * from `nowMs`, a pause of the pen's, unless the runner paused it. */
  liftPen(nowMs: number): void;
  /** The next letter starts: the pen's pause ends at `nowMs`; any other
   * pause stays. */
  lowerPen(nowMs: number): void;
  /** The app leaves the front (TASK-255): if the next fix then comes more
   * than AWAY_AFTER_MS after the last, the run waited from `nowMs`, a pause
   * of the phone's, unless the runner or the pen paused it; a fix sooner
   * (a change of song, a glance at a notification) joins the line as
   * before. */
  leave(nowMs: number): void;
  /** The run is left: what there is goes to the file. */
  stop(): void;
  track(): Track;
};

/** The run in the file when it is this account's (TASK-507): another
 * account's is never gone on with. */
function mineOf(saved: SavedRun | null): SavedRun | null {
  return saved === null || saved.owner === undefined || saved.owner === currentOwner()
    ? saved
    : null;
}

/**
 * The track `startRun(route, nowMs)` would go on with, from `saved` (the
 * file): the run the app was closed during, or one stopped lately; null when
 * it would start a new one (TASK-700). The one place that decides, for the
 * recorder and for the match of a recording, which looks before the
 * recorder starts.
 */
export function wouldResume(
  saved: SavedRun | null,
  route: LatLon[],
  nowMs: number,
): Track | null {
  const mine = mineOf(saved);
  return reopened(mine, route, nowMs)?.track ?? resumable(mine, route, nowMs);
}

/**
 * Records the run along `route` and keeps the file up to date. Starting
 * again the route of a run stopped lately goes on with its track; anything
 * else in the file is replaced at the first fix kept. `walks` are the
 * route's, for a word with the pen up (TASK-198): kept for the score.
 * `activity` is the route's, kept when it is not a run's (TASK-251).
 * `rotationDeg` is how far the route's shape is turned, kept when it is
 * (TASK-232): the run saved shows the drawing turned back. `followed` is
 * what the voice needs of the route, kept when the route has it (TASK-272).
 * A run of the same route the app was closed during goes on at once when
 * closed lately (TASK-304, ADR-0264), otherwise paused until «Resume»
 * (TASK-272, ADR-0240). With the app behind another the file is written
 * as it leaves the front and each fix after is written too (TASK-304): iOS
 * may close MuW there, and the file is what is left of the run. Those fixes
 * go to the journal, a line each, and the file is written whole again every
 * FULL_EVERY_LINES of them (TASK-496).
 */
export function startRun(
  route: LatLon[],
  nowMs: number,
  similarity?: number,
  walks: readonly Walk[] = [],
  activity?: Activity,
  rotationDeg?: number,
  { directions = [], word = null, onFoot = [] }: FollowedRoute = {},
): RunRecorder {
  // Another account's run goes aside first (TASK-507): never written over.
  const owner = currentOwner();
  const mine = mineOf(loadRun());
  const taken = reopened(mine, route, nowMs);
  let track = taken?.track ?? wouldResume(mine, route, nowMs) ?? emptyTrack();
  // «Keep running» counts for this start only (TASK-700).
  goOnWith = null;
  let status: RunStatus = "running";
  let savedMs: number | null = null;
  let unsaved = false;

  // Only with walks: the file of any other run is as it was.
  const walked =
    walks.length > 0 ? { walks: walks.map(([from, to]): Walk => [from, to]) } : {};
  // Only when it is not a run: the file of a run is as it was.
  const sport = activity === undefined || activity === "running" ? {} : { activity };
  // Only when the shape is turned: the file of any other route is as it was.
  const turned =
    typeof rotationDeg === "number" && Number.isFinite(rotationDeg) && rotationDeg !== 0
      ? { rotation_deg: rotationDeg }
      : {};
  // Only what the route has: the file of any other route is as it was.
  const followed = {
    ...(directions.length > 0 ? { directions: [...directions] } : {}),
    ...(typeof word === "string" ? { word } : {}),
    ...(onFoot.length > 0
      ? { on_foot: onFoot.map(([from, to]): Stretch => [from, to]) }
      : {}),
  };

  // The run as it would be in the file, when the last write failed.
  let notWritten: SavedRun | null = null;
  // The whole file this recorder wrote last, for the journal's lines to
  // follow (TASK-496); null before it, after a write the phone refused, and
  // while the journal holds lines of an older file.
  let base: string | null = null;
  // What the file and the journal hold of the track, and the journal's lines.
  let written: { fixes: number; pauses: Pause[] | undefined } = {
    fixes: 0,
    pauses: undefined,
  };
  let lines = 0;

  function save(): void {
    const run: SavedRun = {
      version: 1,
      route,
      similarity,
      ...walked,
      ...sport,
      ...turned,
      ...followed,
      // Whose it is (TASK-507): in the whole file, never in the journal.
      ...(owner !== null ? { owner } : {}),
      track,
      status,
    };
    const done = saveRun(run);
    notWritten = done ? null : run;
    unsaved = false;
    base = done && journalEmptied ? journalBase(track) : null;
    written = { fixes: track.fixes.length, pauses: track.pauses };
    lines = 0;
  }

  // With the app behind another (TASK-496): only what is new, in a line of
  // the journal. The whole file when there is none of this recorder's to
  // follow, every FULL_EVERY_LINES, and when the phone refuses the line.
  function saveBehind(): void {
    if (base === null || lines >= FULL_EVERY_LINES) {
      save();
      return;
    }
    if (!addToJournal(journalLine(base, track, written), lines === 0)) {
      save();
      return;
    }
    written = { fixes: track.fixes.length, pauses: track.pauses };
    lines += 1;
    unsaved = false;
  }

  // When the app left the front, until the first fix after (TASK-255):
  // for a run the app was closed during, its last fix.
  let leftAtMs: number | null = taken?.awayFromMs ?? null;

  // Leaving the front, what there is goes to the file at once (TASK-304):
  // behind another app iOS may close MuW, and only the file is left.
  stopWatchingFront();
  const watchingFront = AppState.addEventListener("change", (next) => {
    if (behind(next) && unsaved && status === "running") {
      save();
    }
  });
  stopWatchingFront = () => watchingFront.remove();

  const recorder: RunRecorder = {
    onFix(fix, arrived) {
      if (status === "arrived") {
        return;
      }
      if (leftAtMs !== null) {
        const last = track.fixes[track.fixes.length - 1];
        // Away long enough that nothing of it was the run (the user's
        // choice, ADR-0219): a pause from then, and a new stretch now.
        // Unless the runner, or the pen, paused the run over the absence
        // anyway: that pause already says so.
        if (
          last !== undefined &&
          fix.timeMs - last.timeMs > AWAY_AFTER_MS &&
          !pausedByHandAfter(track, last.timeMs)
        ) {
          // Worth writing even when this fix is not kept (TASK-496).
          const left = leaveTrack(track, leftAtMs);
          unsaved = unsaved || left !== track;
          track = left;
        }
        leftAtMs = null;
      }
      const next = addFix(track, fix);
      unsaved = unsaved || next !== track;
      track = next;
      if (arrived) {
        status = "arrived";
        save();
        return;
      }
      if (!unsaved) {
        return;
      }
      if (savedMs !== null && behind(AppState.currentState)) {
        savedMs = fix.timeMs;
        saveBehind();
      } else if (savedMs === null || fix.timeMs - savedMs >= SAVE_EVERY_MS) {
        savedMs = fix.timeMs;
        save();
      }
    },
    pause(nowMs, auto = false) {
      const next = pauseTrack(track, nowMs, auto);
      // A pause is rare and worth keeping: written at once.
      if (status === "running" && next !== track) {
        track = next;
        if (track.fixes.length > 0) {
          save();
        }
      }
    },
    resume(nowMs) {
      const next = resumeTrack(track, nowMs);
      if (status === "running" && next !== track) {
        track = next;
        unsaved = true;
      }
    },
    liftPen(nowMs) {
      const next = penUpTrack(track, nowMs);
      // Written at once, as a pause is.
      if (status === "running" && next !== track) {
        track = next;
        if (track.fixes.length > 0) {
          save();
        }
      }
    },
    lowerPen(nowMs) {
      const next = penDownTrack(track, nowMs);
      if (status === "running" && next !== track) {
        track = next;
        unsaved = true;
      }
    },
    leave(nowMs) {
      if (status === "running") {
        leftAtMs = nowMs;
      }
    },
    stop() {
      if (status === "running" && track.fixes.length > 0) {
        status = "stopped";
        save();
      }
      watchingFront.remove();
    },
    track: () => track,
  };
  active = recorder;
  activeNotWritten = () => notWritten;
  return recorder;
}

/** Whether the app is behind another, or the phone locked: «inactive» too,
 * the step before. */
function behind(state: AppStateStatus): boolean {
  return state === "background" || state === "inactive";
}

/** Stops the last recorder writing as the app leaves the front: one run at
 * a time, as in the file. */
let stopWatchingFront: () => void = () => {};

/** Whether a pause of the runner's, or of the pen's, reaches past `sinceMs`. */
function pausedByHandAfter(track: Track, sinceMs: number): boolean {
  return (track.pauses ?? []).some(
    (pause) =>
      pause.auto !== true &&
      pause.away !== true &&
      (pause.toMs === null || pause.toMs > sinceMs),
  );
}

/** The recorder of the run in progress, if navigation started one. */
let active: RunRecorder | null = null;
/** The run of that recorder, when the phone refused its last write. */
let activeNotWritten: () => SavedRun | null = () => null;

/** A run with enough in it to ask for a score: a line, and the route's
 * similarity. */
export type ScorableRun = SavedRun & { similarity: number };

function scorable(run: SavedRun | null): ScorableRun | null {
  return run !== null && run.similarity !== undefined && run.track.fixes.length > 1
    ? { ...run, similarity: run.similarity }
    : null;
}

/** The run in the file when it can be scored, or null. */
export function pendingRun(): ScorableRun | null {
  return scorable(loadRun());
}

/**
 * Ends the run in progress, writing what there is, and gives back what was
 * recorded. From the file, as ever; from memory when the phone refused the
 * write (full, no access), so a run is not lost at «Stop» (TASK-252).
 */
export function endRecording(): SavedRun | null {
  goOnWith = null;
  const recording = active !== null;
  active?.stop();
  const notWritten = recording ? activeNotWritten() : null;
  active = null;
  activeNotWritten = () => null;
  return notWritten ?? loadRun();
}

/**
 * Ends the run in progress, writing what there is, and gives it back when
 * it can be scored (TASK-113): for the finish screen, before navigation
 * itself has stopped.
 */
export function endRun(): ScorableRun | null {
  return scorable(endRecording());
}

/** Deletes every run of `owner` on the phone, set aside or in the file,
 * with their journals: the account is deleted, or its number is now
 * somebody else's (account/phoneOwners.ts, TASK-507). */
export function forgetRunsOf(owner: number): void {
  try {
    for (let n = 1; n <= MAX_ASIDE; n += 1) {
      const aside = asideFiles(owner, n);
      for (const file of [aside.run, aside.journal]) {
        if (file.exists) {
          file.delete();
        }
      }
    }
  } catch {
    // Nothing to delete, or the phone refuses.
  }
  if (ownerInFile() === owner) {
    clearRun();
  }
}
