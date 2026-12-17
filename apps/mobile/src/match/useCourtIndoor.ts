import { useEffect, useState, useSyncExternalStore } from "react";

import { onOwnerChange } from "../account/currentOwner";
import { gymKey } from "../gym/gymKey";
import {
  type CourtIndoor,
  type CourtIndoorMatch,
  endCourtIndoor,
  resumeCourtIndoor,
} from "./courtIndoor";
import { loadCourtIndoor, saveCourtIndoor } from "./courtIndoorStore";
import { TICK_MS } from "./useIndoorMatch";

/**
 * The match of basketball, tennis or padel indoors under way, one for the
 * app (TASK-552 part D1b-A): kept here and in its file at every change, so
 * the sheet before the match and the screen over the app read the same
 * one, and an app opened again finds it. As football's (useIndoorMatch.ts).
 */

/** undefined until the file is read, at the first use. */
let held: CourtIndoor | null | undefined;
const listeners = new Set<() => void>();

function now(): CourtIndoor | null {
  if (held === undefined) {
    held = loadCourtIndoor();
  }
  return held;
}

function put(next: CourtIndoor | null): void {
  held = next;
  saveCourtIndoor(next);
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

/** «Done» on the sheet with «Indoors» on: `match`, set as the sheet said,
 * goes on indoors, unless one is under way already. False when one was. */
export function startCourtIndoor(
  match: CourtIndoorMatch,
  nowMs: number = Date.now(),
): boolean {
  if (now() !== null) {
    return false;
  }
  put({ key: gymKey(nowMs), match: { ...match, endedMs: null } });
  return true;
}

/** Changes the match with `change` (a whistle, a game, a tap, the score);
 * false when there is none. A change of sport is not taken. */
export function changeCourtIndoor(
  change: (match: CourtIndoorMatch) => CourtIndoorMatch,
): boolean {
  const indoor = now();
  if (indoor === null) {
    return false;
  }
  const next = change(indoor.match);
  if (next !== indoor.match && next.sport === indoor.match.sport) {
    put({ ...indoor, match: next });
  }
  return true;
}

/** «Stop»: the match ends now, and goes to its end. */
export function stopCourtIndoor(nowMs: number = Date.now()): boolean {
  return changeCourtIndoor((match) =>
    match.endedMs === null ? endCourtIndoor(match, nowMs) : match,
  );
}

/** «Keep going» from its end: what the end closed goes on. */
export function resumeCourtIndoorMatch(): boolean {
  return changeCourtIndoor((match) =>
    match.endedMs === null ? match : resumeCourtIndoor(match),
  );
}

/** «Save» done or «Discard»: no match any more. */
export function endCourtIndoorMatch(): void {
  put(null);
}

/** For the tests: forget what was read, as an app opened again. */
export function forgetHeldCourtIndoor(): void {
  held = undefined;
  listeners.clear();
}

/** The match and the time, ticking each second while it lasts. */
export function useCourtIndoor(): { indoor: CourtIndoor | null; nowMs: number } {
  const indoor = useSyncExternalStore(subscribe, now, now);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const going = indoor !== null && indoor.match.endedMs === null;
  useEffect(() => {
    if (!going) {
      return;
    }
    const tick = () => setNowMs(Date.now());
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [going]);
  return { indoor, nowMs };
}
