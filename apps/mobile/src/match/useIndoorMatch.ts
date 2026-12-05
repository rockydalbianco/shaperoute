import type { IndoorMatchSport } from "@shaperoute/shared-types";
import { useEffect, useState, useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import { gymKey } from "../gym/gymKey";
import type { IndoorMatch } from "./indoorMatch";
import { loadIndoorMatch, saveIndoorMatch } from "./indoorMatchStore";
import {
  endMatch,
  type MatchSetup,
  type MatchUnderWay,
  newMatch,
  resumeMatch,
  withSetup,
} from "./matchState";

/**
 * The match indoors under way, one for the app (TASK-552 part B6b): kept
 * here and in its file at every change, so the sheet before the whistle
 * and the screen over the app read the same one, and an app opened again
 * finds it. As the swim in a pool (pool/usePoolSwim.ts).
 */

/** undefined until the file is read, at the first use. */
let held: IndoorMatch | null | undefined;
const listeners = new Set<() => void>();

function now(): IndoorMatch | null {
  if (held === undefined) {
    held = loadIndoorMatch();
  }
  return held;
}

function put(next: IndoorMatch | null): void {
  held = next;
  saveIndoorMatch(next);
  for (const listener of [...listeners]) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Another account signed in, or none: its own match is read again, from
// its own file.
onOwnerChange(() => {
  held = undefined;
  for (const listener of [...listeners]) {
    listener();
  }
});

/** «Done» on the sheet with «Indoors» on: a match indoors of `sport`, set
 * as the sheet said, unless one is under way already. `startedMs` is when
 * the sheet opened. False when one was there. */
export function startIndoorMatch(
  sport: IndoorMatchSport,
  setup: MatchSetup,
  startedMs: number,
  nowMs: number = Date.now(),
): boolean {
  if (now() !== null) {
    return false;
  }
  const match = withSetup(newMatch(sport, Math.min(startedMs, nowMs)), setup);
  put({ key: gymKey(nowMs), match: { ...match, sport } });
  return true;
}

/** Changes the match with `change` at this moment (a whistle, a tap, the
 * score); false when there is none. */
export function changeIndoorMatch(
  change: (match: MatchUnderWay, nowMs: number) => MatchUnderWay,
): boolean {
  const indoor = now();
  if (indoor === null) {
    return false;
  }
  const next = change(indoor.match, Date.now());
  if (next !== indoor.match) {
    put({ ...indoor, match: { ...next, sport: indoor.match.sport } });
  }
  return true;
}

/** «Stop»: the match ends now, and goes to its end. */
export function stopIndoorMatch(nowMs: number = Date.now()): boolean {
  return changeIndoorMatch((match) =>
    match.endedMs === null ? endMatch(match, nowMs) : match,
  );
}

/** «Keep going» from its end: the half the end closed goes on (part B7). */
export function resumeIndoorMatch(): boolean {
  return changeIndoorMatch((match) =>
    match.endedMs === null ? match : resumeMatch(match),
  );
}

/** «Save» done or «Discard»: no match any more. */
export function endIndoorMatch(): void {
  put(null);
}

/** For the tests: forget what was read, as an app opened again. */
export function forgetHeldIndoorMatch(): void {
  held = undefined;
  listeners.clear();
}

/** How often the clock ticks while a match lasts. */
export const TICK_MS = 1000;

/** The match and the time, ticking each second while it lasts. */
export function useIndoorMatch(): { indoor: IndoorMatch | null; nowMs: number } {
  const indoor = useSyncExternalStore(subscribe, now, now);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const going = indoor !== null && indoor.match.endedMs === null;
  useEffect(() => {
    if (!going) {
      return;
    }
    // At once, then each second: a match opened again shows its time.
    const tick = () => setNowMs(Date.now());
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [going]);
  return { indoor, nowMs };
}
