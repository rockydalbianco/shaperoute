import {
  SAFETY_CHECKIN_STATES,
  type SafetyCheckin,
  type SafetyCheckinContact,
  type SafetyCheckinRequest,
  type SafetyOkRequest,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../api/accounts";
import { isArrayOf, isNullable, isRecord, isString } from "../api/guards";
import { isSafetyContact, type SafetyApi } from "./safetyApi";

/**
 * The requests of a safety check-in on a live share (TASK-597 part C2,
 * ADR-0463, docs/API.md «Il controllo di sicurezza»): on, how it stands,
 * «I'm OK» and «+30 min», «I've arrived». All with the session token.
 */

/** What the API answers (422) to who has the notifications off:
 * safety_checkins.NO_PUSH. Its code is the one of every 422. */
export const NO_PUSH =
  "Turn on notifications: «Are you OK?» comes before your contacts are warned.";

function send<T>(
  api: SafetyApi,
  method: "GET" | "PUT" | "POST" | "DELETE",
  shareId: string,
  end: "" | "/ok",
  body: unknown,
  accept: (answer: unknown, status: number) => answer is T,
): Promise<AccountOutcome<T>> {
  return ask(
    api.baseUrl,
    `/me/live-shares/${encodeURIComponent(shareId)}/checkin${end}`,
    { method, body, token: api.token },
    accept,
    { fetchFn: api.fetchFn, key: api.key },
  );
}

/** PUT …/checkin: on, with its time and its contacts. */
export function putCheckin(
  api: SafetyApi,
  shareId: string,
  request: SafetyCheckinRequest,
): Promise<AccountOutcome<SafetyCheckin>> {
  return send(api, "PUT", shareId, "", request, isSafetyCheckin);
}

/** GET …/checkin. */
export function fetchCheckin(
  api: SafetyApi,
  shareId: string,
): Promise<AccountOutcome<SafetyCheckin>> {
  return send(api, "GET", shareId, "", undefined, isSafetyCheckin);
}

/** POST …/checkin/ok: «I'm OK», or «+30 min» with `extend_min`. */
export function postCheckinOk(
  api: SafetyApi,
  shareId: string,
  request: SafetyOkRequest = {},
): Promise<AccountOutcome<SafetyCheckin>> {
  return send(api, "POST", shareId, "/ok", request, isSafetyCheckin);
}

/** DELETE …/checkin: «I've arrived». */
export function endCheckin(
  api: SafetyApi,
  shareId: string,
): Promise<AccountOutcome<null>> {
  return send(api, "DELETE", shareId, "", undefined, isNothing);
}

/** GET, «I'm OK» or «I've arrived» of a check-in, or of a share, that is no
 * longer there: asking again changes nothing. The one plain HTTP error of the
 * three is a 404. Never a session that is over: there the check-in goes on,
 * and an answer taken for given would leave the contacts to be warned. */
export function isGone(outcome: AccountOutcome<unknown>): boolean {
  return (
    (outcome.kind === "bad_answer" && outcome.status === 404) ||
    (outcome.kind === "api_error" && outcome.code === "http_error")
  );
}

/** No answer, or none that says what the server did with the request: it may
 * have taken it. */
export function isUnsure(outcome: AccountOutcome<unknown>): boolean {
  return (
    outcome.kind === "unreachable" ||
    (outcome.kind === "bad_answer" && (outcome.status >= 500 || outcome.status < 300))
  );
}

function isChosen(body: unknown): body is SafetyCheckinContact {
  return isRecord(body) && typeof body.told === "boolean" && isSafetyContact(body);
}

export function isSafetyCheckin(body: unknown): body is SafetyCheckin {
  return (
    isRecord(body) &&
    (SAFETY_CHECKIN_STATES as readonly unknown[]).includes(body.state) &&
    isString(body.back_by) &&
    (body.reason === null || body.reason === "late" || body.reason === "still") &&
    isNullable(isString)(body.asked_at) &&
    isNullable(isString)(body.alerted_at) &&
    isArrayOf(isChosen)(body.contacts)
  );
}

function isNothing(body: unknown, status: number): body is null {
  return status === 204 && body === null;
}
