import {
  SAFETY_CONTACT_STATES,
  type SafetyContact,
  type SafetyContactRequest,
  type SafetyContacts,
  type SafetyContactState,
  type SafetyRequest,
  type SafetyRequests,
} from "@shaperoute/shared-types";

import { accountProblem } from "../account/messages";
import { type AccountOutcome, ask } from "../api/accounts";
import { isArrayOf, isRecord, isString } from "../api/guards";
import { isPerson } from "../api/people";
import { t } from "../i18n";

/**
 * The requests of the safety contacts (TASK-597 part C1, ADR-0463,
 * docs/API.md «Il controllo di sicurezza»): the contacts the account keeps,
 * and who asked the account to be theirs. All with the session token.
 * Nothing of an answer is kept on the phone or written in a log: an address
 * here is somebody else's.
 */

export type SafetyApi = {
  baseUrl: string;
  token: string;
  fetchFn?: typeof fetch;
  key?: string | null;
};

type Failed = Exclude<AccountOutcome<unknown>, { kind: "ok" }>;

/** What the API answers (422) for an address that asked not to get MuW's
 * emails: safety_checkins.EMAIL_STOPPED. Its code is the one of every 422. */
export const EMAIL_STOPPED = "This address asked not to receive these emails.";

function options(api: SafetyApi) {
  return { fetchFn: api.fetchFn, key: api.key };
}

/** GET /me/safety-contacts. */
export function fetchSafetyContacts(
  api: SafetyApi,
): Promise<AccountOutcome<SafetyContacts>> {
  return ask(
    api.baseUrl,
    "/me/safety-contacts",
    { method: "GET", token: api.token },
    isSafetyContacts,
    options(api),
  );
}

/** POST /me/safety-contacts: a person the account follows or writes with, or
 * an address. One already saved is given back as it is. */
export function addSafetyContact(
  api: SafetyApi,
  body: SafetyContactRequest,
): Promise<AccountOutcome<SafetyContact>> {
  return ask(
    api.baseUrl,
    "/me/safety-contacts",
    { method: "POST", body, token: api.token },
    isSafetyContact,
    options(api),
  );
}

/** DELETE /me/safety-contacts/{id}. */
export function removeSafetyContact(
  api: SafetyApi,
  id: string,
): Promise<AccountOutcome<null>> {
  return ask(
    api.baseUrl,
    `/me/safety-contacts/${encodeURIComponent(id)}`,
    { method: "DELETE", token: api.token },
    isNothing,
    options(api),
  );
}

/** POST /me/safety-contacts/{id}/invite: the email again, to an address that
 * has not said yes. */
export function inviteSafetyContact(
  api: SafetyApi,
  id: string,
): Promise<AccountOutcome<null>> {
  return ask(
    api.baseUrl,
    `/me/safety-contacts/${encodeURIComponent(id)}/invite`,
    { method: "POST", token: api.token },
    isNothing,
    options(api),
  );
}

/** GET /me/safety-requests: who waits for an answer, and whose contact the
 * account is. */
export function fetchSafetyRequests(
  api: SafetyApi,
): Promise<AccountOutcome<SafetyRequests>> {
  return ask(
    api.baseUrl,
    "/me/safety-requests",
    { method: "GET", token: api.token },
    isSafetyRequests,
    options(api),
  );
}

/** POST /me/safety-requests/{id}/accept or …/decline; «decline» after a yes
 * is «Stop being a contact». */
export function answerSafetyRequest(
  api: SafetyApi,
  id: string,
  answer: "accept" | "decline",
): Promise<AccountOutcome<null>> {
  return ask(
    api.baseUrl,
    `/me/safety-requests/${encodeURIComponent(id)}/${answer}`,
    { method: "POST", token: api.token },
    isNothing,
    options(api),
  );
}

/** A request that failed, in words: an address that wants no emails says so,
 * the rest as every other request of the account. */
export function safetyProblem(failed: Failed): string {
  return failed.kind === "api_error" && failed.message === EMAIL_STOPPED
    ? t("No longer gets MuW emails")
    : accountProblem(failed);
}

/** How a contact stands; an older server says nothing: "ok". */
export function stateOf(contact: SafetyContact): SafetyContactState {
  return contact.state ?? "ok";
}

export function isSafetyContact(body: unknown): body is SafetyContact {
  return (
    isRecord(body) &&
    isString(body.id) &&
    ((isPerson(body.person) && body.email === null) ||
      (body.person === null && isString(body.email))) &&
    (body.state === undefined ||
      (SAFETY_CONTACT_STATES as readonly unknown[]).includes(body.state))
  );
}

export function isSafetyContacts(body: unknown): body is SafetyContacts {
  return isRecord(body) && isArrayOf(isSafetyContact)(body.contacts);
}

function isSafetyRequest(body: unknown): body is SafetyRequest {
  return (
    isRecord(body) &&
    isString(body.id) &&
    isPerson(body.person) &&
    isString(body.asked_at)
  );
}

export function isSafetyRequests(body: unknown): body is SafetyRequests {
  return (
    isRecord(body) &&
    isArrayOf(isSafetyRequest)(body.requests) &&
    isArrayOf(isSafetyRequest)(body.accepted)
  );
}

function isNothing(body: unknown, status: number): body is null {
  return status === 204 && body === null;
}
