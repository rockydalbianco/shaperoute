import type { MatchRequest } from "@shaperoute/shared-types";

import { sessionEnded } from "../account/messages";
import { loadOutbox } from "../activities/outbox";
import { saveMatchOnApi } from "../api/matches";
import { notNow } from "../api/notNow";
import { bareMatch, timesRefused } from "./bareRequest";
import { keptList } from "../storage/keptList";
import { isMatchSport } from "./matchSport";
import { belongsToRun, matchRequest } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { untouchedMatch } from "./untouched";

/**
 * The match of a run just saved (TASK-552 part B3, ADR-0436), in a file of
 * the app's documents, as the gear (gear/gearOut.ts): kept at «Save», it
 * waits here until the API has the run, then goes with
 * PUT /me/matches/{key}. A match the API will not take is dropped, not sent
 * again; one that waited longer than `MATCH_WAIT_DAYS` is dropped unsent.
 */

export const MATCH_OUTBOX_FILE = "match-outbox.json";

export const MATCH_WAIT_DAYS = 30;
const DAY_MS = 86_400_000;

export type MatchWaiting = {
  /** The id of the account the run belongs to (User.id). */
  owner: number;
  /** The run's key in «My activities». */
  key: string;
  request: MatchRequest;
  /** When it was kept, on the phone's clock. */
  keptMs: number;
  /** Sent again without its halves and minutes, after a «no» to them
   * (bareRequest.ts): a second «no» drops it. Absent before. */
  bare?: true;
};

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isMatchWaiting(value: unknown): value is MatchWaiting {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  const request = item.request as Record<string, unknown> | null;
  return (
    typeof item.owner === "number" &&
    typeof item.key === "string" &&
    typeof item.keptMs === "number" &&
    typeof request === "object" &&
    request !== null &&
    typeof request.score_us === "number" &&
    typeof request.score_them === "number"
  );
}

// Written so that a write cut short loses nothing that waited (TASK-252).
const kept = keptList(MATCH_OUTBOX_FILE, isMatchWaiting);

/** The matches in the file, the oldest first. */
export function loadMatchOutbox(): MatchWaiting[] {
  return kept.load();
}

function sameRun(item: MatchWaiting, owner: number, key: string): boolean {
  return item.owner === owner && item.key === key;
}

/** Keeps `request` for the run `key` of `owner`, in place of any earlier
 * one; false when the file could not be written: the run is saved all the
 * same, without its match. */
export function keepMatchFor(
  owner: number,
  key: string,
  request: MatchRequest,
  nowMs: number = Date.now(),
): boolean {
  const others = loadMatchOutbox().filter((item) => !sameRun(item, owner, key));
  return kept.save([...others, { owner, key, request, keptMs: nowMs }]);
}

/**
 * At «Save» of the run `key` of `owner`, recorded as `activity` with these
 * fixes: the match under way of this recording, if any, waits for the run
 * here and leaves matchStore.ts. False when there is none, or when it could
 * not be kept (then it stays under way, for the next «Save»).
 */
export function keepMatchOfRun(
  owner: number,
  key: string,
  activity: string | null,
  track: readonly { time_ms: number }[],
  nowMs: number = Date.now(),
): boolean {
  if (activity === null || !isMatchSport(activity) || track.length === 0) {
    return false;
  }
  const match = loadMatch();
  const first = track[0].time_ms;
  const last = track[track.length - 1].time_ms;
  if (
    match === null ||
    match.sport !== activity ||
    !belongsToRun(match, first, last, nowMs)
  ) {
    return false;
  }
  if (untouchedMatch(match)) {
    // Never touched: no 0–0 in the season, the run alone (TASK-700).
    saveMatch(null);
    return false;
  }
  const kept = keepMatchFor(owner, key, matchRequest(match, first, last), nowMs);
  if (kept) {
    saveMatch(null);
  }
  return kept;
}

/** The match of the run `key` of `owner`, without its halves and minutes,
 * for the next round. */
function bareAgain(owner: number, key: string): void {
  kept.save(
    loadMatchOutbox().map((item) =>
      sameRun(item, owner, key)
        ? { ...item, request: bareMatch(item.request), bare: true }
        : item,
    ),
  );
}

/** Takes whatever waits for the run `key` of `owner` out of the file. */
export function forgetMatchFor(owner: number, key: string): void {
  const list = loadMatchOutbox();
  const next = list.filter((item) => !sameRun(item, owner, key));
  if (next.length !== list.length) {
    kept.save(next);
  }
}

/** Lets go of every match of `owner` (account/phoneOwners.ts). */
export function forgetMatchesOf(owner: number): void {
  const list = loadMatchOutbox();
  const next = list.filter((item) => item.owner !== owner);
  if (next.length !== list.length) {
    kept.save(next);
  }
}

/**
 * Sends the matches of `owner` whose run the API has, the oldest first;
 * those of a run still on the phone wait with it. A match that went, or
 * that the API will not take, leaves the file; with no network they all
 * wait. "session_ended" when the API says the session is over.
 */
export async function sendWaitingMatches(
  baseUrl: string,
  token: string,
  owner: number,
  options: Options = {},
  nowMs: number = Date.now(),
): Promise<"done" | "session_ended"> {
  const waiting = new Set(
    loadOutbox()
      .filter((run) => run.owner === owner)
      .map((run) => run.id),
  );
  for (const item of loadMatchOutbox()) {
    if (item.owner !== owner) {
      continue;
    }
    if (nowMs - item.keptMs > MATCH_WAIT_DAYS * DAY_MS) {
      forgetMatchFor(owner, item.key);
      continue;
    }
    if (waiting.has(item.key)) {
      continue;
    }
    const outcome = await saveMatchOnApi(
      baseUrl,
      token,
      item.key,
      item.request,
      options,
    );
    if (sessionEnded(outcome)) {
      return "session_ended";
    }
    const waits = notNow(outcome);
    if (waits === "all_wait") {
      // No network, or the API is away: this match and the rest wait.
      return "done";
    }
    if (waits === "this_waits") {
      // Not a «no» (an API without the route yet): it alone waits.
      continue;
    }
    if (item.bare !== true && timesRefused(outcome)) {
      // A «no» to its halves or minutes: once more without them (TASK-700).
      bareAgain(owner, item.key);
      continue;
    }
    forgetMatchFor(owner, item.key);
  }
  return "done";
}
