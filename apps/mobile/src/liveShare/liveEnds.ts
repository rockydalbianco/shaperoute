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
 * left when that gives up, or when the app was closed, `useLiveEnds` sends
 * again. One the app was closed in the middle of goes on, when its run does.
 *
 * - Each line is of the account that made the live, and is sent with that
 *   account signed in and no other.
 * - An account has one line at most: as it makes a live the server ends the
 *   ones before, so a new one lets go of them. That is also why nothing here
 *   can end the live that is on.
 * - A line lasts a day, as the live on the server.
 * - An id, its link, some times and the last numbers without the heart
 *   rate: never a position.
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
  /** Its link, once it has one: a new one would end those given already. */
  url: string | null;
  madeMs: number;
  /** The time of its run's first point, by which the same run is known when
   * the app opens again; null before it, and for a recording without a
   * track. */
  run: number | null;
  /** Null while it goes on; and after that, when the app was closed in the
   * middle of it. */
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

function isKeptLive(value: unknown): value is KeptLive {
  return (
    isRecord(value) &&
    typeof value.owner === "number" &&
    typeof value.id === "string" &&
    (value.url === null || typeof value.url === "string") &&
    typeof value.madeMs === "number" &&
    (value.run === null || typeof value.run === "number") &&
    isEnd(value.end)
  );
}

const kept = keptList(LIVE_ENDS_FILE, isKeptLive);
/** The lives of this opening of the app that `liveSharer.ts` still sends. */
const inHand = new Set<string>();
const listeners = new Set<() => void>();

/** A live just made for `owner`: those before it are over on the server. */
export function liveMade(owner: number | null, id: string, url: string | null): void {
  if (owner === null) {
    return;
  }
  inHand.add(id);
  const others = kept.load().filter((live) => live.owner !== owner);
  const line: KeptLive = { owner, id, url, madeMs: Date.now(), run: null, end: null };
  kept.save([...others, line].slice(-MAX_LIVE_ENDS));
}

/** What is known of it since: its link, or the first point of its run. */
export function liveKnown(id: string, known: { url: string } | { run: number }): void {
  change(id, (live) => ({ ...live, ...known }));
}

/** Its run goes on, the app open again: it is in hand once more. */
export function liveTakenUp(id: string): void {
  inHand.add(id);
}

/** Its end was asked for, and is about to be sent. «Stop sharing» counts
 * more than the end of the activity. */
export function liveEndAsked(id: string, end: LiveEndAsked): void {
  change(id, (live) =>
    live.end !== null && end.kind !== "stopped"
      ? live
      : { ...live, end: withoutHeart(end) },
  );
}

function withoutHeart(end: LiveEndAsked): LiveEndAsked {
  return end.kind === "stopped"
    ? end
    : { ...end, stats: { ...end.stats, heart_bpm: null } };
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
 * told again from here, as over. */
export function liveEndNotHeard(id: string): void {
  inHand.delete(id);
  change(id, (live) => ({ ...live, end: live.end ?? { kind: "stopped" } }));
  for (const listener of [...listeners]) {
    listener();
  }
}

function change(id: string, next: (live: KeptLive) => KeptLive): void {
  const list = kept.load();
  if (list.some((live) => live.id === id)) {
    kept.save(list.map((live) => (live.id === id ? next(live) : live)));
  }
}

/** The lives of `owner` whose end is to be told, without those still in the
 * hands of who sends them. The ones of a day ago are over, and go. */
export function livesToEnd(owner: number): KeptLive[] {
  const list = kept.load();
  const lasting = list.filter((live) => Date.now() - live.madeMs < LIFE_MS);
  if (lasting.length !== list.length) {
    kept.save(lasting);
  }
  return lasting.filter((live) => live.owner === owner && !inHand.has(live.id));
}

/** Calls `listener` each time an end is left to tell, until the returned
 * function is called. */
export function onLiveToEnd(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Takes the line of `owner` out: its account is deleted, or its number is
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
  listeners.clear();
}
