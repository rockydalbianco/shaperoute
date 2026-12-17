import type {
  CourtMatchRequest,
  IndoorCourtMatchRequest,
} from "@shaperoute/shared-types";

import { sessionEnded } from "../account/messages";
import type { AccountOutcome } from "../api/accounts";
import { saveCourtMatchOnApi } from "../api/courtMatches";
import { worthAgain } from "../api/drawings";
import { saveIndoorCourtMatchOnApi } from "../api/indoorCourtMatches";
import { ownedKept } from "../storage/ownedKept";
import { COURT_MATCHES_ON } from "./courtOn";
import { COURT_OUTBOX_MAX, COURT_RETRY_MS, COURT_WAIT_DAYS } from "./courtOut";

/**
 * The matches of basketball, tennis or padel indoors saved and not on the
 * API yet (TASK-552 part D1b-A), in a file of the account signed in
 * (ADR-0446), as football's (indoorOutbox.ts): a match saved without a
 * network goes when the app next has one.
 *
 * Each holds its run and its match, which go in this order: first
 * PUT /me/indoor-court-matches/{key}, then PUT /me/court-matches/{key}, so
 * the match is never sent before its run. What the API says no to, as for
 * a court match with its track (courtOut.ts):
 * - a body it will not take (422) is dropped (its run, if sent, stays);
 * - any other «no» (404 from an API without these endpoints yet, 409) waits
 *   and is asked again no sooner than `COURT_RETRY_MS` later;
 * - one kept longer than `COURT_WAIT_DAYS` is dropped unsent, and the file
 *   holds at most `COURT_OUTBOX_MAX`, the oldest leaving first.
 *
 * All of it only while `COURT_MATCHES_ON` (courtOn.ts).
 */

export const COURT_INDOOR_OUTBOX_FILE = "court-indoor-outbox.json";

const DAY_MS = 86_400_000;

export type CourtIndoorWaiting = {
  key: string;
  run: IndoorCourtMatchRequest;
  match: CourtMatchRequest;
  /** When it was kept, on the phone's clock. */
  keptMs: number;
  /** The API has the run: only the match is left to send. */
  runSent?: boolean;
  /** When the API last said «no» other than 422 to it; absent before. */
  triedMs?: number;
};

function isCourtIndoorWaiting(value: unknown): value is CourtIndoorWaiting {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  const run = item.run as Record<string, unknown> | null | undefined;
  const match = item.match as Record<string, unknown> | null | undefined;
  return (
    typeof item.key === "string" &&
    typeof item.keptMs === "number" &&
    typeof run === "object" &&
    run !== null &&
    typeof run.activity === "string" &&
    typeof run.started_at === "string" &&
    typeof run.ended_at === "string" &&
    typeof match === "object" &&
    match !== null &&
    typeof match.score_us === "number" &&
    typeof match.score_them === "number" &&
    (item.runSent === undefined || typeof item.runSent === "boolean") &&
    (item.triedMs === undefined || typeof item.triedMs === "number")
  );
}

const kept = ownedKept(COURT_INDOOR_OUTBOX_FILE);

/** The matches in the file, the oldest first. */
export function loadCourtIndoorOutbox(): CourtIndoorWaiting[] {
  const value = kept.load();
  return Array.isArray(value) ? value.filter(isCourtIndoorWaiting) : [];
}

/** What keepCourtIndoorWaiting did: kept (or there already), not written,
 * or nothing at all while the court matches are off. */
export type CourtIndoorKept = "kept" | "not_written" | "off";

/** Adds a match to the file, once, letting the oldest go past
 * `COURT_OUTBOX_MAX`. */
export function keepCourtIndoorWaiting(
  waiting: Omit<CourtIndoorWaiting, "keptMs" | "runSent" | "triedMs">,
  nowMs: number = Date.now(),
  on: boolean = COURT_MATCHES_ON,
): CourtIndoorKept {
  if (!on) {
    return "off";
  }
  const list = loadCourtIndoorOutbox();
  if (list.some((item) => item.key === waiting.key)) {
    return "kept";
  }
  const room = list.slice(Math.max(0, list.length + 1 - COURT_OUTBOX_MAX));
  return kept.save([...room, { ...waiting, keptMs: nowMs }]) ? "kept" : "not_written";
}

function change(
  key: string,
  update: (item: CourtIndoorWaiting) => CourtIndoorWaiting | null,
): void {
  const list = loadCourtIndoorOutbox();
  const next = list.flatMap((item) => {
    if (item.key !== key) {
      return [item];
    }
    const changed = update(item);
    return changed === null ? [] : [changed];
  });
  kept.save(next);
}

/** Takes the match `key` out of the file («Discard» of its run, or sent). */
export function forgetCourtIndoorWaiting(key: string): void {
  if (loadCourtIndoorOutbox().some((item) => item.key === key)) {
    change(key, () => null);
  }
}

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** What a round did: "sent" when the API took at least a run or a match. */
export type CourtIndoorRound = "nothing" | "sent" | "session_ended";

/** Taken by the API, or a body it will never take: nothing left to send. */
function refused(outcome: AccountOutcome<unknown>): boolean {
  return outcome.kind === "api_error" && outcome.code === "invalid_request";
}

/**
 * Sends the matches waiting, the oldest first: the run, then the match.
 * A match the API took, or whose body it will not take, leaves the file;
 * one it said another «no» to waits for a later round; with no network
 * they all wait. Nothing while the court matches are off.
 */
export async function sendCourtIndoorWaiting(
  baseUrl: string,
  token: string,
  options: Options = {},
  nowMs: number = Date.now(),
  on: boolean = COURT_MATCHES_ON,
): Promise<CourtIndoorRound> {
  if (!on) {
    return "nothing";
  }
  let sent = false;
  for (const item of loadCourtIndoorOutbox()) {
    if (nowMs - item.keptMs > COURT_WAIT_DAYS * DAY_MS) {
      forgetCourtIndoorWaiting(item.key);
      continue;
    }
    // Said «no» a moment ago: not again so soon. With the clock set back
    // (tried after now) it is simply asked.
    const tried = item.triedMs;
    if (tried !== undefined && nowMs >= tried && nowMs - tried < COURT_RETRY_MS) {
      continue;
    }
    if (item.runSent !== true) {
      const run = await saveIndoorCourtMatchOnApi(
        baseUrl,
        token,
        item.key,
        item.run,
        options,
      );
      if (sessionEnded(run)) {
        return "session_ended";
      }
      if (worthAgain(run)) {
        // No network, or the API is away: this match and the rest wait.
        break;
      }
      if (run.kind !== "ok") {
        if (refused(run)) {
          forgetCourtIndoorWaiting(item.key);
        } else {
          change(item.key, (one) => ({ ...one, triedMs: nowMs }));
        }
        continue;
      }
      change(item.key, (one) => ({ ...one, runSent: true }));
      sent = true;
    }
    const match = await saveCourtMatchOnApi(
      baseUrl,
      token,
      item.key,
      item.match,
      options,
    );
    if (sessionEnded(match)) {
      return "session_ended";
    }
    if (worthAgain(match)) {
      break;
    }
    if (match.kind === "ok" || refused(match)) {
      // Taken, or never: the run stays on the API either way.
      forgetCourtIndoorWaiting(item.key);
      sent = sent || match.kind === "ok";
    } else {
      change(item.key, (one) => ({ ...one, triedMs: nowMs }));
    }
  }
  return sent ? "sent" : "nothing";
}
