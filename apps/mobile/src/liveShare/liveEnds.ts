import { LIVE_LINK_LIFE_S, type LiveStats } from "@shaperoute/shared-types";

import { isRecord } from "../api/guards";
import { keptList } from "../storage/keptList";

/**
 * The lives whose end the server may not have heard (TASK-592 part G1-8),
 * kept on the phone so that none stays open with nobody to end it: without
 * network at the end of the activity or at «Stop sharing», a live goes on
 * for a day, «LIVE» in the Feed and behind its link, at the last point that
 * got through.
 *
 * A live is written down as it is made and goes once the server has its end.
 * In between it is in the hands of who sends it (`liveSharer.ts`). What is
 * left when that gives up, or when the app was closed, is seen to by
 * `useLiveEnds`.
 *
 * - Each line is of the account that made the live, and is sent with that
 *   account signed in and no other.
 * - An account has one line at most: as it makes a live the server ends the
 *   ones before, so a new one lets go of them. That is also why nothing here
 *   can end the live that is on.
 * - One more, without an id, from when a live is asked for until there is word
 *   of it. Its answer may never come: the server may have made it all the
 *   same, and then it is in the Feed with nobody to send it. `useLiveEnds`
 *   looks for it there.
 * - A line lasts a day, as the live on the server.
 * - An id, two times and the last numbers without the heart rate: never a
 *   position.
 */

export const LIVE_ENDS_FILE = "live-ends.json";
/** As long as the live lasts on the server, by the phone's clock. */
const LIFE_MS = LIVE_LINK_LIFE_S * 1000;
/** The lines of all the accounts together; past it the oldest go. */
export const MAX_LIVE_ENDS = 10;

/** What is left to tell the server. */
export type LiveEndAsked =
  /** «Stop sharing». */
  | { kind: "stopped" }
  /** The activity ended, then, with these numbers. */
  | { kind: "finished"; atMs: number; stats: LiveStats };

export type KeptLive = {
  /** The account it belongs to (User.id). */
  owner: number;
  /** The live's id (LiveShare.id). */
  id: string;
  madeMs: number;
  /** Null while nobody ended it: it goes on, the app was closed in the
   * middle of it, or the server turned it away. */
  end: LiveEndAsked | null;
};

function isEnd(value: unknown): value is LiveEndAsked | null {
  return (
    value === null ||
    (isRecord(value) &&
      (value.kind === "stopped" ||
        (value.kind === "finished" &&
          typeof value.atMs === "number" &&
          isRecord(value.stats))))
  );
}

/** A live asked for, and no word of it. */
type AskedLive = { owner: number; id: null; madeMs: number; end: null };

function isLine(value: unknown): value is KeptLive | AskedLive {
  return (
    isRecord(value) &&
    typeof value.owner === "number" &&
    (typeof value.id === "string" || value.id === null) &&
    typeof value.madeMs === "number" &&
    isEnd(value.end)
  );
}

const kept = keptList(LIVE_ENDS_FILE, isLine);
/** The lives of this opening of the app that `liveSharer.ts` still sends. */
const inHand = new Set<string>();
/** The accounts with a live asked for whose answer may still come. */
const awaited = new Set<number>();
const listeners = new Set<() => void>();

/** A live is asked for, for `owner`: said before the request leaves. */
export function liveAsked(owner: number | null): void {
  if (owner === null) {
    return;
  }
  awaited.add(owner);
  const line: AskedLive = { owner, id: null, madeMs: Date.now(), end: null };
  kept.save([...withoutAsked(owner), line].slice(-MAX_LIVE_ENDS));
}

/** The server said no to it, or has none: nothing is to be looked for. */
export function liveNotMade(owner: number | null): void {
  if (owner !== null) {
    awaited.delete(owner);
    kept.save(withoutAsked(owner));
  }
}

/** No answer came: it is looked for. */
export function liveUnheard(owner: number | null): void {
  if (owner !== null) {
    awaited.delete(owner);
    sayToTell();
  }
}

/** Whether the server may have a live of `owner` that this phone asked for and
 * does not know. */
export function liveLost(owner: number): boolean {
  return (
    !awaited.has(owner) &&
    lasting().some((live) => live.owner === owner && live.id === null)
  );
}

function withoutAsked(owner: number): (KeptLive | AskedLive)[] {
  return kept.load().filter((live) => live.owner !== owner || live.id !== null);
}

/** Whether the live `id` is written here: this phone made it. */
export function liveKept(id: string): boolean {
  return kept.load().some((live) => live.id === id);
}

/** A live just made for `owner`: those before it are over on the server. */
export function liveMade(owner: number | null, id: string): void {
  if (owner === null) {
    return;
  }
  awaited.delete(owner);
  inHand.add(id);
  const others = kept.load().filter((live) => live.owner !== owner);
  const line: KeptLive = { owner, id, madeMs: Date.now(), end: null };
  kept.save([...others, line].slice(-MAX_LIVE_ENDS));
}

/** Its end was asked for, and is about to be sent. «Stop sharing» counts
 * more than the end of the activity. */
export function liveEndAsked(id: string, end: LiveEndAsked): void {
  change(id, (before) => {
    if (before !== null && end.kind !== "stopped") {
      return before;
    }
    return end.kind === "stopped"
      ? end
      : { ...end, stats: { ...end.stats, heart_bpm: null } };
  });
}

/** The server has its end: nothing is left to tell. */
export function liveEndHeard(id: string): void {
  inHand.delete(id);
  const list = kept.load();
  const next = list.filter((live) => live.id !== id);
  if (next.length !== list.length) {
    kept.save(next);
  }
}

/** Who sent it gives up, or the server said no more than «not here»: it is
 * seen to from here, by the end asked for or as one nobody ended. */
export function liveEndNotHeard(id: string): void {
  inHand.delete(id);
  sayToTell();
}

/** An activity ended: a live that nobody ended may have waited for it. */
export function activityOver(): void {
  sayToTell();
}

/** The server was just reached: what waits is seen to now, not at its turn. */
export function serverReached(): void {
  sayToTell();
}

function sayToTell(): void {
  for (const listener of [...listeners]) {
    listener();
  }
}

function change(
  id: string,
  next: (before: LiveEndAsked | null) => LiveEndAsked | null,
): void {
  const list = kept.load();
  if (list.some((live) => live.id === id)) {
    kept.save(
      list.map((live) => (live.id === id ? { ...live, end: next(live.end) } : live)),
    );
  }
}

/** The lives of `owner` that nobody sends any more and whose end the server
 * may not have. The ones of a day ago are over, and go. */
export function livesToEnd(owner: number): KeptLive[] {
  return lasting().filter(
    (live): live is KeptLive =>
      live.owner === owner && live.id !== null && !inHand.has(live.id),
  );
}

/** The lines of less than a day ago: the others go. */
function lasting(): (KeptLive | AskedLive)[] {
  const list = kept.load();
  const last = list.filter((live) => Date.now() - live.madeMs < LIFE_MS);
  if (last.length !== list.length) {
    kept.save(last);
  }
  return last;
}

/** Calls `listener` each time an end may be left to tell, until the returned
 * function is called. */
export function onLiveToEnd(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Takes the lines of `owner` out: its account is deleted, or its number is
 * somebody else's now (account/phoneOwners.ts). */
export function forgetLiveEndsOf(owner: number): void {
  const list = kept.load();
  const next = list.filter((live) => live.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}

/** For the tests: as when the app opens. What is in the file stays. */
export function reopenLiveEnds(): void {
  inHand.clear();
  awaited.clear();
  listeners.clear();
}
