import type { IndoorMatchRequest, MatchRequest } from "@shaperoute/shared-types";

import { ownedKept } from "../storage/ownedKept";

/**
 * The matches indoors saved and not on the API yet (TASK-552 part B6b), in
 * a file of the account signed in (ADR-0446), as the swims in a pool
 * (pool/poolOutbox.ts): a match saved without a network goes when the app
 * next has one.
 *
 * Each holds its run and its match, which go in this order: the match
 * waits here, not in the file of the matches of runs (matchOut.ts), until
 * the API has the run, so it is never sent before it. `runSent` says the
 * first went and only the second is left.
 */

export const INDOOR_OUTBOX_FILE = "indoor-outbox.json";

/** The matches of one account the phone holds, as for the swims. */
export const MAX_INDOOR_WAITING = 20;

export type IndoorWaiting = {
  key: string;
  run: IndoorMatchRequest;
  match: MatchRequest;
  /** The API has the run: only the match is left to send. */
  runSent?: boolean;
  /** The API will not take it (422, or 409 for a key of another run): it
   * is not sent again. */
  refused?: { code: string; message: string };
};

function isIndoorWaiting(value: unknown): value is IndoorWaiting {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  const run = item.run as Record<string, unknown> | null | undefined;
  const match = item.match as Record<string, unknown> | null | undefined;
  return (
    typeof item.key === "string" &&
    typeof run === "object" &&
    run !== null &&
    typeof run.activity === "string" &&
    typeof run.started_at === "string" &&
    typeof run.ended_at === "string" &&
    typeof match === "object" &&
    match !== null &&
    Array.isArray(match.halves) &&
    Array.isArray(match.events) &&
    (item.runSent === undefined || typeof item.runSent === "boolean")
  );
}

const kept = ownedKept(INDOOR_OUTBOX_FILE);

export function loadIndoorOutbox(): IndoorWaiting[] {
  const value = kept.load();
  return Array.isArray(value) ? value.filter(isIndoorWaiting) : [];
}

/** What keepIndoorWaiting did, as keepPoolWaiting. */
export type IndoorKept = "kept" | "full" | "not_written";

/** Adds `waiting` to the file, once. */
export function keepIndoorWaiting(waiting: IndoorWaiting): IndoorKept {
  const list = loadIndoorOutbox();
  if (list.some((item) => item.key === waiting.key)) {
    return "kept";
  }
  if (list.length >= MAX_INDOOR_WAITING) {
    return "full";
  }
  return kept.save([...list, waiting]) ? "kept" : "not_written";
}

function change(key: string, update: (item: IndoorWaiting) => IndoorWaiting): void {
  const list = loadIndoorOutbox();
  kept.save(list.map((item) => (item.key === key ? update(item) : item)));
}

/** The API has the run of `key`: only its match is left. */
export function runOfIndoorSent(key: string): void {
  change(key, (item) => ({ ...item, runSent: true }));
}

/** Takes the match `key` out of the file: the API has both. */
export function stopIndoorWaiting(key: string): void {
  const list = loadIndoorOutbox();
  const next = list.filter((item) => item.key !== key);
  if (next.length !== list.length) {
    kept.save(next);
  }
}

/** Marks the match `key` as one the API will not take. */
export function refuseIndoorWaiting(
  key: string,
  refused: { code: string; message: string },
): void {
  change(key, (item) => ({ ...item, refused }));
}

/** The matches still to send, the oldest first. */
export function indoorToSend(): IndoorWaiting[] {
  return loadIndoorOutbox().filter((item) => item.refused === undefined);
}
