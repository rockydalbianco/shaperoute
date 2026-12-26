import { sessionEnded } from "../account/messages";
import type { AccountOutcome } from "./accounts";
import { notNow } from "./notNow";

/**
 * One round of a sport's waiting list going up (TASK-572, ADR-0449): the
 * workouts at the gym, the swims in a pool, the stretching sessions. Each
 * item is sent in turn, with the rule of the runs (TASK-252,
 * `activities/activitiesDoor.ts`): an item the API will not take now waits
 * for the next round and does not keep those after it waiting too.
 *
 * - `ok`: `handlers.sent`, and the count of failures in a row starts again;
 * - a refusal for good (`invalid_request`, `http_error`): `handlers.refused`,
 *   and the item is not sent again; not for an API without the route yet,
 *   which refuses nothing (notNow.ts): the item waits;
 * - no network, or the API asking to slow down: the round stops, every
 *   item waits;
 * - the session ended: the round stops;
 * - anything else: the item waits and the round goes on to the next; a
 *   second failure in a row with the API failing on its own side (a 500)
 *   stops it, so an API in trouble is not sent every item that waits.
 */

/** How many items in a row the API may fail on before the round stops: one
 * item it cannot take must not hold the others, and an API in trouble must
 * not be sent every item that waits. The same as the runs'. */
export const MAX_FAILED_IN_A_ROW = 2;

/** Why a round ended: every item tried, no network (or the API asking to
 * slow down), the session ended, or the API failing again and again. */
export type RoundEnd = "done" | "rest" | "session_ended" | "server_trouble";

export type RoundHandlers<T> = {
  /** The API has `item`: it leaves the list. */
  sent: (item: T) => void;
  /** The API will never take `item`: it stays on the phone, not sent again. */
  refused: (item: T, why: { code: string; message: string }) => void;
};

/** After these answers the items behind would fare no better: no network,
 * or the API asking to slow down. */
function restWaits(outcome: AccountOutcome<unknown>): boolean {
  return (
    outcome.kind === "unreachable" ||
    (outcome.kind === "api_error" && outcome.code === "too_many_requests")
  );
}

/** The API failing on its own side, not refusing the item. */
function serverFailed(outcome: AccountOutcome<unknown>): boolean {
  return outcome.kind === "bad_answer" && outcome.status >= 500;
}

/** The API will not take the item, and sending it again changes nothing. */
function refusedForGood(
  outcome: AccountOutcome<unknown>,
): outcome is Extract<AccountOutcome<unknown>, { kind: "api_error" }> {
  return (
    outcome.kind === "api_error" &&
    (outcome.code === "invalid_request" || outcome.code === "http_error") &&
    notNow(outcome) === null
  );
}

/** Sends `items` in turn with `sendOne`, as above; tells how many went
 * and why the round ended. */
export async function sendWaitingRound<T>(
  items: readonly T[],
  sendOne: (item: T) => Promise<AccountOutcome<unknown>>,
  handlers: RoundHandlers<T>,
): Promise<{ sent: number; end: RoundEnd }> {
  let sent = 0;
  let failed = 0;
  for (const item of items) {
    const outcome = await sendOne(item);
    if (outcome.kind === "ok") {
      failed = 0;
      handlers.sent(item);
      sent += 1;
      continue;
    }
    if (refusedForGood(outcome)) {
      handlers.refused(item, { code: outcome.code, message: outcome.message });
      continue;
    }
    if (restWaits(outcome)) {
      return { sent, end: "rest" };
    }
    if (sessionEnded(outcome)) {
      return { sent, end: "session_ended" };
    }
    // The API is there and will not take this item now: it waits, and
    // the round goes on. A second answer like it in a row, with the API
    // failing on its own side, is the API in trouble.
    failed += 1;
    if (failed >= MAX_FAILED_IN_A_ROW && serverFailed(outcome)) {
      return { sent, end: "server_trouble" };
    }
  }
  return { sent, end: "done" };
}
