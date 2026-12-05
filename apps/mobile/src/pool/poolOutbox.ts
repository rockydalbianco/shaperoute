import type { PoolSwimRequest } from "@shaperoute/shared-types";

import type { DrawingChoice } from "../api/drawings";
import { waitingList, type WaitingKept } from "../storage/waitingList";

/**
 * The swims in a pool saved and not on the API yet (TASK-400 part B), in a
 * file of their own, as the workouts at the gym (gym/gymOutbox.ts): a swim
 * saved without a network goes when the app next has one. Each belongs to
 * the account signed in at «Save».
 */

export const POOL_OUTBOX_FILE = "pool-outbox.json";

/** The swims of one account the phone holds to send, as for the workouts;
 * those the API refused do not count (TASK-572). */
export const MAX_POOL_WAITING = 20;

export type PoolWaiting = {
  /** The account it belongs to (User.id). */
  owner: number;
  key: string;
  request: PoolSwimRequest;
  /** Its post, as the end of the swim chose it (TASK-400 part C): it goes
   * once the API has the swim, as a workout's. Its photos and their order
   * wait in their own files. */
  drawing?: DrawingChoice;
  /** The API will not take it (422, or 409 for a key of a run): it is not
   * sent again. */
  refused?: { code: string; message: string };
};

function isPoolWaiting(value: unknown): value is PoolWaiting {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  const request = item.request as Record<string, unknown> | null | undefined;
  return (
    typeof item.owner === "number" &&
    typeof item.key === "string" &&
    typeof request === "object" &&
    request !== null &&
    typeof request.started_at === "string" &&
    typeof request.ended_at === "string" &&
    typeof request.pool_length_m === "number" &&
    typeof request.lengths === "number"
  );
}

const kept = waitingList(POOL_OUTBOX_FILE, isPoolWaiting, MAX_POOL_WAITING);

export function loadPoolOutbox(): PoolWaiting[] {
  return kept.load();
}

/** What keepPoolWaiting did, as keepGymWaiting. */
export type PoolKept = WaitingKept;

/** Adds `swim` to the file, once. */
export function keepPoolWaiting(swim: PoolWaiting): PoolKept {
  return kept.keep(swim);
}

/** Takes the swim `key` of `owner` out of the file. */
export function stopPoolWaiting(owner: number, key: string): void {
  kept.stop(owner, key);
}

/** Marks the swim `key` of `owner` as one the API will not take. */
export function refusePoolWaiting(
  owner: number,
  key: string,
  refused: { code: string; message: string },
): void {
  kept.refuse(owner, key, refused);
}

/** The swims of `owner` still to send, the oldest first. */
export function poolToSend(owner: number): PoolWaiting[] {
  return kept.toSend(owner);
}

/** Takes every swim of `owner` out of the file: they are not of the
 * account signed in (account/phoneOwners.ts, TASK-507), or the account is
 * deleted. Those of the other accounts stay. */
export function forgetPoolOf(owner: number): void {
  kept.forgetOf(owner);
}
