import {
  LIVE_CHEERS,
  type LiveCheer,
  type LiveCheerKind,
  type LiveCheerPref,
  type LiveCheerRequest,
  type LiveCheers,
  type LiveCheerSent,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../api/accounts";
import { isArrayOf, isRecord, isString } from "../api/guards";
import { isPerson } from "../api/people";

/**
 * The cheers of who watches somebody active (TASK-592 part E1, ADR-0456,
 * docs/API.md «Il tifo dal vivo»): one of the four ready cheers to a
 * person, never to a live, with the session token. The server finds the
 * activity the sender sees now; a 404 says there is none to cheer. Who is
 * active reads them, mutes them and says thanks by the live's id (part E2).
 */

export type CheersApi = {
  baseUrl: string;
  token: string;
  fetchFn?: typeof fetch;
  key?: string | null;
};

/** POST /users/{public_id}/live-cheers. */
export function sendCheer(
  api: CheersApi,
  publicId: string,
  cheer: LiveCheerKind,
): Promise<AccountOutcome<LiveCheerSent>> {
  const body: LiveCheerRequest = { cheer };
  return ask(
    api.baseUrl,
    `/users/${encodeURIComponent(publicId)}/live-cheers`,
    { method: "POST", body, token: api.token },
    isLiveCheerSent,
    { fetchFn: api.fetchFn, key: api.key },
  );
}

function isCheerKind(value: unknown): value is LiveCheerKind {
  return (LIVE_CHEERS as readonly unknown[]).includes(value);
}

export function isLiveCheerSent(body: unknown): body is LiveCheerSent {
  return (
    isRecord(body) &&
    isCheerKind(body.cheer) &&
    isString(body.again_at) &&
    Number.isFinite(Date.parse(body.again_at))
  );
}

function shareCheers(shareId: string): string {
  return `/me/live-shares/${encodeURIComponent(shareId)}/cheers`;
}

/** GET /me/live-shares/{id}/cheers?after=: the cheers after the last read. */
export function readCheers(
  api: CheersApi,
  shareId: string,
  after: string | null,
): Promise<AccountOutcome<LiveCheers>> {
  const query = after === null ? "" : `?after=${encodeURIComponent(after)}`;
  return ask(
    api.baseUrl,
    `${shareCheers(shareId)}${query}`,
    { method: "GET", token: api.token },
    isLiveCheers,
    { fetchFn: api.fetchFn, key: api.key },
  );
}

/** PUT (muted) or DELETE …/cheers/mute: «Mute cheers» for this activity. */
export function muteCheers(
  api: CheersApi,
  shareId: string,
  muted: boolean,
): Promise<AccountOutcome<null>> {
  return ask(
    api.baseUrl,
    `${shareCheers(shareId)}/mute`,
    { method: muted ? "PUT" : "DELETE", token: api.token },
    isEmpty,
    { fetchFn: api.fetchFn, key: api.key },
  );
}

/** POST …/cheers/thanks: «Say thanks», a notification to each who cheered. */
export function sayThanks(
  api: CheersApi,
  shareId: string,
): Promise<AccountOutcome<null>> {
  return ask(
    api.baseUrl,
    `${shareCheers(shareId)}/thanks`,
    { method: "POST", token: api.token },
    isEmpty,
    { fetchFn: api.fetchFn, key: api.key },
  );
}

/** GET /me/live-cheers: the switch of «Settings». */
export function readCheerPref(api: CheersApi): Promise<AccountOutcome<LiveCheerPref>> {
  return ask(
    api.baseUrl,
    "/me/live-cheers",
    { method: "GET", token: api.token },
    isLiveCheerPref,
    { fetchFn: api.fetchFn, key: api.key },
  );
}

/** PUT /me/live-cheers. */
export function saveCheerPref(
  api: CheersApi,
  muted: boolean,
): Promise<AccountOutcome<LiveCheerPref>> {
  const body: LiveCheerPref = { muted };
  return ask(
    api.baseUrl,
    "/me/live-cheers",
    { method: "PUT", body, token: api.token },
    isLiveCheerPref,
    { fetchFn: api.fetchFn, key: api.key },
  );
}

function isEmpty(body: unknown, status: number): body is null {
  return status === 204 && body === null;
}

function isLiveCheer(body: unknown): body is LiveCheer {
  return (
    isRecord(body) &&
    isString(body.id) &&
    isPerson(body.person) &&
    isCheerKind(body.cheer) &&
    isString(body.at)
  );
}

export function isLiveCheers(body: unknown): body is LiveCheers {
  return (
    isRecord(body) &&
    isArrayOf(isLiveCheer)(body.cheers) &&
    Number.isInteger(body.people) &&
    (body.people as number) >= 0 &&
    typeof body.muted === "boolean" &&
    typeof body.thanked === "boolean"
  );
}

export function isLiveCheerPref(body: unknown): body is LiveCheerPref {
  return isRecord(body) && typeof body.muted === "boolean";
}
