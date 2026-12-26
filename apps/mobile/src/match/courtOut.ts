import type { CourtMatchRequest } from "@shaperoute/shared-types";

import { sessionEnded } from "../account/messages";
import { loadOutbox } from "../activities/outbox";
import type { AccountOutcome } from "../api/accounts";
import { saveCourtMatchOnApi } from "../api/courtMatches";
import { worthAgain } from "../api/drawings";
import { keptList } from "../storage/keptList";
import { bareCourt, timesRefused } from "./bareRequest";
import { basketBelongsToRun, basketRequest } from "./basketState";
import { COURT_MATCHES_ON } from "./courtOn";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { untouchedBasket } from "./untouched";

/**
 * The court match of a run just saved (TASK-552 part D2a, ADR-0436), in a
 * file of the app's documents, as a football match (matchOut.ts) in a file
 * of its own: kept at «Save», it waits here until the API has the run, then
 * goes with PUT /me/court-matches/{key}.
 *
 * What the API says no to:
 * - a body it will not take (422) is dropped, not sent again;
 * - «not there» (404) waits: an API that has no court matches yet answers
 *   so too, and the match must not be lost for it. It is asked again no
 *   sooner than `COURT_RETRY_MS` later, never in a tight loop.
 * The file never grows without end: a match that waited longer than
 * `COURT_WAIT_DAYS` is dropped unsent, and an account keeps at most
 * `COURT_OUTBOX_MAX`, the oldest leaving first.
 *
 * All of it only while `COURT_MATCHES_ON` (courtOn.ts): off, nothing is
 * kept and nothing is sent.
 */

export const COURT_OUTBOX_FILE = "court-match-outbox.json";

export const COURT_WAIT_DAYS = 30;
export const COURT_OUTBOX_MAX = 50;
/** How long a match the API said «not there» to waits before it is sent
 * again. */
export const COURT_RETRY_MS = 3_600_000;
const DAY_MS = 86_400_000;

export type CourtWaiting = {
  /** The id of the account the run belongs to (User.id). */
  owner: number;
  /** The run's key in «My activities». */
  key: string;
  request: CourtMatchRequest;
  /** When it was kept, on the phone's clock. */
  keptMs: number;
  /** When the API last said «not there» to it; absent before. */
  triedMs?: number;
  /** Sent again without its periods and times, after a «no» to them
   * (bareRequest.ts): a second «no» drops it. Absent before. */
  bare?: true;
};

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isCourtWaiting(value: unknown): value is CourtWaiting {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  const request = item.request as Record<string, unknown> | null;
  return (
    typeof item.owner === "number" &&
    typeof item.key === "string" &&
    typeof item.keptMs === "number" &&
    (item.triedMs === undefined || typeof item.triedMs === "number") &&
    typeof request === "object" &&
    request !== null &&
    typeof request.score_us === "number" &&
    typeof request.score_them === "number"
  );
}

// Written so that a write cut short loses nothing that waited (TASK-252).
const kept = keptList(COURT_OUTBOX_FILE, isCourtWaiting);

/** The matches in the file, the oldest first. */
export function loadCourtOutbox(): CourtWaiting[] {
  return kept.load();
}

function sameRun(item: CourtWaiting, owner: number, key: string): boolean {
  return item.owner === owner && item.key === key;
}

/** Keeps `request` for the run `key` of `owner`, in place of any earlier
 * one, and lets the account's oldest go past `COURT_OUTBOX_MAX`; false when
 * the file could not be written: the run is saved all the same, without its
 * match. */
export function keepCourtMatchFor(
  owner: number,
  key: string,
  request: CourtMatchRequest,
  nowMs: number = Date.now(),
): boolean {
  const others = loadCourtOutbox().filter((item) => !sameRun(item, owner, key));
  const mine = others.filter((item) => item.owner === owner);
  const gone = new Set(mine.slice(0, Math.max(0, mine.length + 1 - COURT_OUTBOX_MAX)));
  return kept.save([
    ...others.filter((item) => !gone.has(item)),
    { owner, key, request, keptMs: nowMs },
  ]);
}

/**
 * At «Save» of the run `key` of `owner`, recorded as `activity` with these
 * fixes: the court match under way of this recording, if any, waits for
 * the run here and leaves courtStore.ts. False when there is none, when it
 * could not be kept (then it stays under way, for the next «Save»), and
 * always while the court matches are off.
 */
export function keepCourtMatchOfRun(
  owner: number,
  key: string,
  activity: string | null,
  track: readonly { time_ms: number }[],
  nowMs: number = Date.now(),
  on: boolean = COURT_MATCHES_ON,
): boolean {
  if (!on || activity !== "basketball" || track.length === 0) {
    return false;
  }
  const match = loadCourtMatch();
  const first = track[0].time_ms;
  const last = track[track.length - 1].time_ms;
  if (
    match === null ||
    match.sport !== activity ||
    !basketBelongsToRun(match, first, last, nowMs)
  ) {
    return false;
  }
  if (untouchedBasket(match)) {
    // Never touched: no 0–0 in the season, the run alone (TASK-700).
    saveCourtMatch(null);
    return false;
  }
  const done = keepCourtMatchFor(owner, key, basketRequest(match, first, last), nowMs);
  if (done) {
    saveCourtMatch(null);
  }
  return done;
}

/** Takes whatever waits for the run `key` of `owner` out of the file. */
export function forgetCourtMatchFor(owner: number, key: string): void {
  const list = loadCourtOutbox();
  const next = list.filter((item) => !sameRun(item, owner, key));
  if (next.length !== list.length) {
    kept.save(next);
  }
}

/** Lets go of every court match of `owner` (account/phoneOwners.ts). */
export function forgetCourtMatchesOf(owner: number): void {
  const list = loadCourtOutbox();
  const next = list.filter((item) => item.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}

function markTried(owner: number, key: string, nowMs: number): void {
  kept.save(
    loadCourtOutbox().map((item) =>
      sameRun(item, owner, key) ? { ...item, triedMs: nowMs } : item,
    ),
  );
}

/** The match of the run `key` of `owner`, without its periods and times,
 * for the next round. */
function bareAgain(owner: number, key: string): void {
  kept.save(
    loadCourtOutbox().map((item) =>
      sameRun(item, owner, key)
        ? { ...item, request: bareCourt(item.request), bare: true }
        : item,
    ),
  );
}

/** The API took it, or will never take this body: it leaves the file. */
function settled(outcome: AccountOutcome<unknown>): boolean {
  return (
    outcome.kind === "ok" ||
    (outcome.kind === "api_error" && outcome.code === "invalid_request")
  );
}

/**
 * Sends the court matches of `owner` whose run the API has, the oldest
 * first; those of a run still on the phone wait with it. A match that went,
 * or whose body the API will not take, leaves the file; one the API has no
 * place for yet waits for a later round; with no network they all wait.
 * "session_ended" when the API says the session is over. Nothing while the
 * court matches are off.
 */
export async function sendWaitingCourtMatches(
  baseUrl: string,
  token: string,
  owner: number,
  options: Options = {},
  nowMs: number = Date.now(),
  on: boolean = COURT_MATCHES_ON,
): Promise<"done" | "session_ended"> {
  if (!on) {
    return "done";
  }
  const waiting = new Set(
    loadOutbox()
      .filter((run) => run.owner === owner)
      .map((run) => run.id),
  );
  for (const item of loadCourtOutbox()) {
    if (item.owner !== owner) {
      continue;
    }
    if (nowMs - item.keptMs > COURT_WAIT_DAYS * DAY_MS) {
      forgetCourtMatchFor(owner, item.key);
      continue;
    }
    if (waiting.has(item.key)) {
      continue;
    }
    // Said «not there» a moment ago: not again so soon. With the clock set
    // back (tried after now) it is simply asked.
    const tried = item.triedMs;
    if (tried !== undefined && nowMs >= tried && nowMs - tried < COURT_RETRY_MS) {
      continue;
    }
    const outcome = await saveCourtMatchOnApi(
      baseUrl,
      token,
      item.key,
      item.request,
      options,
    );
    if (sessionEnded(outcome)) {
      return "session_ended";
    }
    if (worthAgain(outcome)) {
      // No network, or the API is away: this match and the rest wait.
      return "done";
    }
    if (item.bare !== true && timesRefused(outcome)) {
      // A «no» to its periods or times: once more without them (TASK-700).
      bareAgain(owner, item.key);
    } else if (settled(outcome)) {
      forgetCourtMatchFor(owner, item.key);
    } else {
      markTried(owner, item.key, nowMs);
    }
  }
  return "done";
}
