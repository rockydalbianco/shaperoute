import type { GolfRoundRequest } from "@shaperoute/shared-types/src/golf";

import { sessionEnded } from "../account/messages";
import { loadOutbox } from "../activities/outbox";
import type { AccountOutcome } from "../api/accounts";
import { worthAgain } from "../api/drawings";
import { saveGolfRoundOnApi } from "../api/golfRounds";
import { keptList } from "../storage/keptList";
import { GOLF_ON } from "./golfOn";
import { golfBelongsToRun, golfRequest, knownPars } from "./golfState";
import { loadGolfRound, saveGolfRound } from "./golfStore";
import { rememberPars } from "./parMemory";

/**
 * The round of golf of a run just saved (TASK-552 part C3, ADR-0436), in a
 * file of the app's documents, as a court match (match/courtOut.ts): kept
 * at «Save», it waits here until the API has the run, then goes with
 * PUT /me/golf-rounds/{key}.
 *
 * What the API says no to:
 * - a body it will not take (422) is dropped, not sent again;
 * - «not there» (404) waits: an API that has no rounds yet answers so too,
 *   and the round must not be lost for it. It is asked again no sooner than
 *   `GOLF_RETRY_MS` later, never in a tight loop.
 * The file never grows without end: a round that waited longer than
 * `GOLF_WAIT_DAYS` is dropped unsent, and an account keeps at most
 * `GOLF_OUTBOX_MAX`, the oldest leaving first.
 *
 * All of it only while `GOLF_ON` (golfOn.ts): off, nothing is kept and
 * nothing is sent.
 */

export const GOLF_OUTBOX_FILE = "golf-round-outbox.json";

export const GOLF_WAIT_DAYS = 30;
export const GOLF_OUTBOX_MAX = 50;
export const GOLF_RETRY_MS = 3_600_000;
const DAY_MS = 86_400_000;

export type GolfWaiting = {
  /** The id of the account the run belongs to (User.id). */
  owner: number;
  /** The run's key in «My activities». */
  key: string;
  request: GolfRoundRequest;
  /** When it was kept, on the phone's clock. */
  keptMs: number;
  /** When the API last said «not there» to it; absent before. */
  triedMs?: number;
};

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isGolfWaiting(value: unknown): value is GolfWaiting {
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
    typeof request.holes_count === "number" &&
    Array.isArray(request.holes)
  );
}

// Written so that a write cut short loses nothing that waited (TASK-252).
const kept = keptList(GOLF_OUTBOX_FILE, isGolfWaiting);

/** The rounds in the file, the oldest first. */
export function loadGolfOutbox(): GolfWaiting[] {
  return kept.load();
}

function sameRun(item: GolfWaiting, owner: number, key: string): boolean {
  return item.owner === owner && item.key === key;
}

/** Keeps `request` for the run `key` of `owner`, in place of any earlier
 * one, and lets the account's oldest go past `GOLF_OUTBOX_MAX`; false when
 * the file could not be written. */
export function keepGolfRoundFor(
  owner: number,
  key: string,
  request: GolfRoundRequest,
  nowMs: number = Date.now(),
): boolean {
  const others = loadGolfOutbox().filter((item) => !sameRun(item, owner, key));
  const mine = others.filter((item) => item.owner === owner);
  const gone = new Set(mine.slice(0, Math.max(0, mine.length + 1 - GOLF_OUTBOX_MAX)));
  return kept.save([
    ...others.filter((item) => !gone.has(item)),
    { owner, key, request, keptMs: nowMs },
  ]);
}

/**
 * At «Save» of the run `key` of `owner`, recorded as `activity` with these
 * fixes: the round under way of this recording, if any, waits for the run
 * here and leaves golfStore.ts; its pars are remembered for the course
 * (parMemory.ts). False when there is none, when it could not be kept
 * (then it stays under way, for the next «Save»), when no hole was played,
 * and always while golf is off.
 */
export function keepGolfRoundOfRun(
  owner: number,
  key: string,
  activity: string | null,
  track: readonly { time_ms: number }[],
  nowMs: number = Date.now(),
  on: boolean = GOLF_ON,
): boolean {
  if (!on || activity !== "golf" || track.length === 0) {
    return false;
  }
  const round = loadGolfRound();
  const first = track[0].time_ms;
  const last = track[track.length - 1].time_ms;
  if (round === null || !golfBelongsToRun(round, first, last, nowMs)) {
    return false;
  }
  const request = golfRequest(round);
  rememberPars(owner, round.course.osm, knownPars(round));
  if (request.holes.length === 0) {
    // Nothing played: nothing to send, and the round is over.
    saveGolfRound(null);
    return false;
  }
  const done = keepGolfRoundFor(owner, key, request, nowMs);
  if (done) {
    saveGolfRound(null);
  }
  return done;
}

/** Takes whatever waits for the run `key` of `owner` out of the file
 * («Discard» of its run). */
export function forgetGolfRoundFor(owner: number, key: string): void {
  const list = loadGolfOutbox();
  const next = list.filter((item) => !sameRun(item, owner, key));
  if (next.length !== list.length) {
    kept.save(next);
  }
}

/** Lets go of every round of `owner` (account/phoneOwners.ts). */
export function forgetGolfRoundsOf(owner: number): void {
  const list = loadGolfOutbox();
  const next = list.filter((item) => item.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}

function markTried(owner: number, key: string, nowMs: number): void {
  kept.save(
    loadGolfOutbox().map((item) =>
      sameRun(item, owner, key) ? { ...item, triedMs: nowMs } : item,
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
 * Sends the rounds of `owner` whose run the API has, the oldest first;
 * those of a run still on the phone wait with it. "session_ended" when the
 * API says the session is over. Nothing while golf is off.
 */
export async function sendWaitingGolfRounds(
  baseUrl: string,
  token: string,
  owner: number,
  options: Options = {},
  nowMs: number = Date.now(),
  on: boolean = GOLF_ON,
): Promise<"done" | "session_ended"> {
  if (!on) {
    return "done";
  }
  const waiting = new Set(
    loadOutbox()
      .filter((run) => run.owner === owner)
      .map((run) => run.id),
  );
  for (const item of loadGolfOutbox()) {
    if (item.owner !== owner) {
      continue;
    }
    if (nowMs - item.keptMs > GOLF_WAIT_DAYS * DAY_MS) {
      forgetGolfRoundFor(owner, item.key);
      continue;
    }
    if (waiting.has(item.key)) {
      continue;
    }
    const tried = item.triedMs;
    if (tried !== undefined && nowMs >= tried && nowMs - tried < GOLF_RETRY_MS) {
      continue;
    }
    const outcome = await saveGolfRoundOnApi(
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
      // No network, or the API is away: this round and the rest wait.
      return "done";
    }
    if (settled(outcome)) {
      forgetGolfRoundFor(owner, item.key);
    } else {
      markTried(owner, item.key, nowMs);
    }
  }
  return "done";
}
