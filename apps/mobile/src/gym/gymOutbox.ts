import type { GymSessionRequest } from "@shaperoute/shared-types";

import type { DrawingChoice } from "../api/drawings";
import { waitingList, type WaitingKept } from "../storage/waitingList";

/**
 * The workouts saved and not on the API yet (TASK-385 part B), in a file of
 * their own beside the runs' (activities/outbox.ts, whose runs have a
 * track): a workout saved without a network goes when the app next has
 * one. Each belongs to the account signed in at «Save».
 */

export const GYM_OUTBOX_FILE = "gym-outbox.json";

/** The workouts of one account the phone holds to send, as for the runs;
 * those the API refused do not count (TASK-572). */
export const MAX_GYM_WAITING = 20;

export type GymWaiting = {
  /** The account it belongs to (User.id). */
  owner: number;
  key: string;
  request: GymSessionRequest;
  /** Its post, as the end of the workout chose it (TASK-385 part D): it
   * goes once the API has the workout, as a run's drawing. Its photos and
   * their order wait in their own files. */
  drawing?: DrawingChoice;
  /** «Show exercises» turned off at the end: told once the API has it. */
  show?: boolean;
  /** The API will not take it (422, or 409 for a key of a run): it is not
   * sent again. */
  refused?: { code: string; message: string };
};

function isGymWaiting(value: unknown): value is GymWaiting {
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
    typeof request.ended_at === "string"
  );
}

const kept = waitingList(GYM_OUTBOX_FILE, isGymWaiting, MAX_GYM_WAITING);

export function loadGymOutbox(): GymWaiting[] {
  return kept.load();
}

/** What keepGymWaiting did, as keepWaiting of the runs. */
export type GymKept = WaitingKept;

/** Adds `workout` to the file, once. */
export function keepGymWaiting(workout: GymWaiting): GymKept {
  return kept.keep(workout);
}

/** Takes the workout `key` of `owner` out of the file. */
export function stopGymWaiting(owner: number, key: string): void {
  kept.stop(owner, key);
}

/** Marks the workout `key` of `owner` as one the API will not take. */
export function refuseGymWaiting(
  owner: number,
  key: string,
  refused: { code: string; message: string },
): void {
  kept.refuse(owner, key, refused);
}

/** The workouts of `owner` still to send, the oldest first. */
export function gymToSend(owner: number): GymWaiting[] {
  return kept.toSend(owner);
}

/** Takes every workout of `owner` out of the file: they are not of the
 * account signed in (account/phoneOwners.ts, TASK-507), or the account is
 * deleted. Those of the other accounts stay. */
export function forgetGymOf(owner: number): void {
  kept.forgetOf(owner);
}
