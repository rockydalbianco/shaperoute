import {
  type LiveShare,
  type LiveShareCreated,
  type LiveShareMade,
  type LiveShareRequest,
  type LiveShareSent,
  type LiveUpdate,
  type LiveAudience,
  type LiveItem,
  type LivesPage,
  type LiveView,
  type PlannedLiveRequest,
  SAFETY_CHECKIN_OPEN,
} from "@shaperoute/shared-types";

import { authHeaders } from "../api/accounts";
import { apiKey, keyHeaders } from "../api/apiUrl";
import { isRecord } from "../api/guards";

/**
 * The three requests of «Share live» (TASK-424 part B1, ADR-0352;
 * docs/API.md «Live shares»): make the link, send what is new, stop it.
 * All with the session token. Only `fetch`: no new dependency.
 */

/** How a request ended, as the sender needs it. */
export type LiveAnswer<T> =
  | { kind: "ok"; value: T }
  /** 410, 404 or 401: the link is over, or no longer this account's. */
  | { kind: "ended" }
  /** Another 4xx (a 422 for points out of time): sending it again changes
   * nothing. With `openCheckin`, a new live refused (409) because a safety
   * check-in is still open on that share (TASK-597 part C2). */
  | { kind: "rejected"; status: number; openCheckin?: string }
  /** No network, a 5xx or a 429: the same can go again later. */
  | { kind: "retry"; status: number | null };

export type LiveApiOptions = {
  baseUrl: string;
  token: string;
  fetchFn?: typeof fetch;
  key?: string | null;
};

/** An update is small and comes again in 15 s: it never waits longer. */
export const UPDATE_TIMEOUT_MS = 10_000;
/** Making the link: the runner waits for it with the sheet open. */
export const CREATE_TIMEOUT_MS = 20_000;

async function send<T>(
  { baseUrl, token, fetchFn = fetch, key = apiKey() }: LiveApiOptions,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body: unknown,
  timeoutMs: number,
  accept: (answer: unknown) => answer is T,
): Promise<LiveAnswer<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let status: number;
  let answer: unknown = null;
  try {
    const response = await fetchFn(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...keyHeaders(key),
        ...authHeaders(token),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    status = response.status;
    if ((response.ok && status !== 204) || status === 409) {
      answer = await response.json().catch(() => undefined);
    }
  } catch {
    return { kind: "retry", status: null };
  } finally {
    clearTimeout(timer);
  }
  if (status >= 200 && status < 300) {
    return accept(answer) ? { kind: "ok", value: answer } : { kind: "retry", status };
  }
  if (status === 410 || status === 404 || status === 401) {
    return { kind: "ended" };
  }
  if (status === 429 || status >= 500) {
    return { kind: "retry", status };
  }
  const openCheckin = status === 409 ? openCheckinOf(answer) : null;
  return openCheckin === null
    ? { kind: "rejected", status }
    : { kind: "rejected", status, openCheckin };
}

/** The share whose safety check-in is still open, when a 409 says so
 * (fixtures/safety-checkin-open.json); null for any other. */
function openCheckinOf(answer: unknown): string | null {
  const error = isRecord(answer) ? answer.error : null;
  return isRecord(error) &&
    error.code === SAFETY_CHECKIN_OPEN &&
    typeof error.share_id === "string"
    ? error.share_id
    : null;
}

function isCreated(value: unknown): value is LiveShareCreated {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.url === "string" &&
    value.url !== ""
  );
}

/** A share made without its link (TASK-468): `url` is null. */
function isMade(value: unknown): value is LiveShareMade {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    (value.url === null || (typeof value.url === "string" && value.url !== ""))
  );
}

function isSent(value: unknown): value is LiveShareSent {
  return isRecord(value) && Array.isArray(value.sent) && Array.isArray(value.skipped);
}

export function isView(value: unknown): value is LiveView {
  return (
    isRecord(value) && typeof value.status === "string" && Array.isArray(value.points)
  );
}

export function isLiveItem(value: unknown): value is LiveItem {
  return (
    isRecord(value) && typeof value.id === "string" && typeof value.state === "string"
  );
}

function isLiveItems(value: unknown): value is LiveItem[] {
  return Array.isArray(value) && value.every(isLiveItem);
}

function isLivesPage(value: unknown): value is LivesPage {
  return isRecord(value) && Array.isArray(value.lives);
}

function isShare(value: unknown): value is LiveShare {
  return isRecord(value) && typeof value.status === "string";
}

function isNothing(value: unknown): value is null {
  return value === null;
}

/** POST /me/live-shares: the new link, its token in `url`. */
export function createLiveShare(
  options: LiveApiOptions,
  request: LiveShareRequest,
): Promise<LiveAnswer<LiveShareCreated>> {
  return send(
    options,
    "POST",
    "/me/live-shares",
    request,
    CREATE_TIMEOUT_MS,
    isCreated,
  );
}

/** POST /me/live-shares/{id}/updates: the new points and the numbers. */
export function sendLiveUpdate(
  options: LiveApiOptions,
  id: string,
  update: LiveUpdate,
): Promise<LiveAnswer<LiveShare>> {
  return send(
    options,
    "POST",
    `/me/live-shares/${encodeURIComponent(id)}/updates`,
    update,
    UPDATE_TIMEOUT_MS,
    isShare,
  );
}

/** DELETE /me/live-shares/{id}: the link stops, its points go. */
export function stopLiveShareRequest(
  options: LiveApiOptions,
  id: string,
): Promise<LiveAnswer<null>> {
  return send(
    options,
    "DELETE",
    `/me/live-shares/${encodeURIComponent(id)}`,
    undefined,
    UPDATE_TIMEOUT_MS,
    isNothing,
  );
}

/** POST /me/live-shares with `link` and `heart_visible` (TASK-468): a share
 * made only for the chat has no link, `url` null. */
export function createLiveShareMade(
  options: LiveApiOptions,
  request: LiveShareRequest,
): Promise<LiveAnswer<LiveShareMade>> {
  return send(options, "POST", "/me/live-shares", request, CREATE_TIMEOUT_MS, isMade);
}

/** POST /me/live-shares/{id}/link: its link, made now (a new token). */
export function makeLiveLink(
  options: LiveApiOptions,
  id: string,
): Promise<LiveAnswer<LiveShareCreated>> {
  return send(
    options,
    "POST",
    `/me/live-shares/${encodeURIComponent(id)}/link`,
    undefined,
    CREATE_TIMEOUT_MS,
    isCreated,
  );
}

/** POST /me/live-shares/{id}/send: «Send in MuW», a message to each
 * person (TASK-468 part A1b). */
export function sendLiveShareTo(
  options: LiveApiOptions,
  id: string,
  publicIds: string[],
): Promise<LiveAnswer<LiveShareSent>> {
  return send(
    options,
    "POST",
    `/me/live-shares/${encodeURIComponent(id)}/send`,
    { to: publicIds },
    CREATE_TIMEOUT_MS,
    isSent,
  );
}

/** GET /live-shares/{id}?after=: what a signed-in viewer sees (TASK-468).
 * «ended» (404, 401) for one it may not see, or gone. */
export function fetchLiveView(
  options: LiveApiOptions,
  id: string,
  after: number,
): Promise<LiveAnswer<LiveView>> {
  return send(
    options,
    "GET",
    `/live-shares/${encodeURIComponent(id)}?after=${after}`,
    undefined,
    UPDATE_TIMEOUT_MS,
    isView,
  );
}

/** PATCH /me/live-shares/{id}: who sees it in the Feed (TASK-468 part B2a,
 * «Live in the Feed»). */
export function setLiveAudience(
  options: LiveApiOptions,
  id: string,
  audience: LiveAudience,
): Promise<LiveAnswer<LiveShare>> {
  return send(
    options,
    "PATCH",
    `/me/live-shares/${encodeURIComponent(id)}`,
    { audience_feed: audience },
    CREATE_TIMEOUT_MS,
    isShare,
  );
}

/** PATCH /me/live-shares/{id}: whether its viewers in the app see the heart
 * rate. */
export function setLiveHeart(
  options: LiveApiOptions,
  id: string,
  visible: boolean,
): Promise<LiveAnswer<LiveShare>> {
  return send(
    options,
    "PATCH",
    `/me/live-shares/${encodeURIComponent(id)}`,
    { heart_visible: visible },
    CREATE_TIMEOUT_MS,
    isShare,
  );
}

/** GET /lives: the Feed's row, one's own and the followed accounts' lives
 * (the user's choice 7), the going on first. */
export function fetchLives(
  options: LiveApiOptions,
  cursor: string | null = null,
): Promise<LiveAnswer<LivesPage>> {
  const query = cursor === null ? "" : `?cursor=${encodeURIComponent(cursor)}`;
  return send(
    options,
    "GET",
    `/lives${query}`,
    undefined,
    UPDATE_TIMEOUT_MS,
    isLivesPage,
  );
}

/** PUT or DELETE /planned-lives/{id}/reminder: «Remind me», or not. */
export function setReminder(
  options: LiveApiOptions,
  plannedLiveId: string,
  on: boolean,
): Promise<LiveAnswer<null>> {
  return send(
    options,
    on ? "PUT" : "DELETE",
    `/planned-lives/${encodeURIComponent(plannedLiveId)}/reminder`,
    undefined,
    UPDATE_TIMEOUT_MS,
    isNothing,
  );
}

/** POST /me/planned-lives: a live planned in advance (TASK-468 part B2b1). */
export function planLive(
  options: LiveApiOptions,
  request: PlannedLiveRequest,
): Promise<LiveAnswer<LiveItem>> {
  return send(
    options,
    "POST",
    "/me/planned-lives",
    request,
    CREATE_TIMEOUT_MS,
    isLiveItem,
  );
}

/** GET /me/planned-lives: one's own not over, the soonest first, each with
 * `can_start`. */
export function fetchMyPlannedLives(
  options: LiveApiOptions,
): Promise<LiveAnswer<LiveItem[]>> {
  return send(
    options,
    "GET",
    "/me/planned-lives",
    undefined,
    UPDATE_TIMEOUT_MS,
    isLiveItems,
  );
}

/** POST /me/planned-lives/{id}/start: its share, without a link. */
export function startPlannedLiveRequest(
  options: LiveApiOptions,
  plannedLiveId: string,
  poolLengthM: number | null = null,
): Promise<LiveAnswer<LiveShareMade>> {
  return send(
    options,
    "POST",
    `/me/planned-lives/${encodeURIComponent(plannedLiveId)}/start`,
    poolLengthM === null ? {} : { pool_length_m: poolLengthM },
    CREATE_TIMEOUT_MS,
    isMade,
  );
}

/** PUT /me/planned-lives/{id}/post: the post the live became (TASK-468
 * part B2b2, the user's choice 5). */
export function tiePlannedLivePost(
  options: LiveApiOptions,
  plannedLiveId: string,
  drawingId: string,
): Promise<LiveAnswer<null>> {
  return send(
    options,
    "PUT",
    `/me/planned-lives/${encodeURIComponent(plannedLiveId)}/post`,
    { drawing_id: drawingId },
    UPDATE_TIMEOUT_MS,
    isNothing,
  );
}
