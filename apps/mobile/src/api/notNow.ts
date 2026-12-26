import { sessionEnded } from "../account/messages";
import type { AccountOutcome } from "./accounts";

/**
 * Whether an answer is a «no» (TASK-705). Every list of what waits on the
 * phone asks here before it lets an item go or marks it refused: an item
 * dropped for an answer that was not the API's word on it is lost, and
 * nobody is told.
 *
 * Not a «no»:
 * - no answer, or one that is not the API's (the page of a public Wi-Fi, a
 *   proxy with the API away);
 * - the session ended, or the API's key not the app's (401);
 * - the API asking to slow down (429), or failing on its own side (5xx);
 * - the body that did not arrive in time (408);
 * - an API older than the app, without the route asked (404, 405).
 *
 * What is left is the API's: a body it will not take, a key of another post,
 * a run it does not have any more. Null for those, and for an `ok`.
 */

/** What waits: every item, as those behind would fare no better; or this
 * one alone, and the round goes on to the next, so that it holds nobody. */
export type NotNow = "all_wait" | "this_waits";

/** The same for whichever item is sent now: too many requests, a key the
 * API does not know, its database away or busy. */
const ALL_WAIT: readonly string[] = [
  "too_many_requests",
  "unauthorized",
  "accounts_unavailable",
];

/** The API failed on this item (500, 503): the next may go. */
const THIS_WAITS: readonly string[] = [
  "engine_error",
  "map_data_unavailable",
  "ai_unavailable",
  "provider_unavailable",
];

/** What the API says with `http_error`, the code of its true refusals too,
 * when it refuses nothing: no such route (404), or not with this method
 * (405), and a body that came too late (408). An outcome does not carry the
 * status: the words tell them apart, and
 * services/api/tests/test_missing_route_words.py holds them. */
const NO_REFUSAL: readonly string[] = [
  "Not Found",
  "Method Not Allowed",
  "The request's body did not arrive in time.",
];

export function notNow(outcome: AccountOutcome<unknown>): NotNow | null {
  switch (outcome.kind) {
    case "ok":
      return null;
    case "unreachable":
      return "all_wait";
    case "bad_answer":
      return outcome.status >= 500 ? "all_wait" : "this_waits";
    case "api_error":
      if (sessionEnded(outcome) || ALL_WAIT.includes(outcome.code)) {
        return "all_wait";
      }
      return THIS_WAITS.includes(outcome.code) ||
        (outcome.code === "http_error" && NO_REFUSAL.includes(outcome.message))
        ? "this_waits"
        : null;
  }
}

/** Whether it is a «no» in the API's own words (`http_error`): a 404 or a 409
 * about what was asked. A code this app does not know is not one of them. */
export function isOwnRefusal(outcome: AccountOutcome<unknown>): boolean {
  return (
    outcome.kind === "api_error" &&
    outcome.code === "http_error" &&
    notNow(outcome) === null
  );
}
