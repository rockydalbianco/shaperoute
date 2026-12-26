import {
  LIVE_MAP_AUDIENCES,
  type LiveMapAudience,
  type LiveMapDot,
  type LiveMapPref,
  type LiveMapPrefRequest,
  type LiveMapShareRequest,
  type LiveMapView,
  RUN_ACTIVITIES,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../api/accounts";
import {
  isArrayOf,
  isFiniteNumber,
  isNullable,
  isRecord,
  isString,
} from "../api/guards";
import { isPerson } from "../api/people";

/**
 * The Live map's requests (TASK-592 part D, ADR-0456, docs/API.md «La mappa
 * Live»): who may see the account on the map (GET/PUT /me/live-map), a live
 * of one's own put on the map or taken off it (PUT/DELETE
 * /me/live-shares/{id}/map), and who is in a box of the map (GET
 * /live-map). All with the session token.
 *
 * The app shows a position as the server sent it: who does not follow gets
 * the centre of a cell from the server, and nothing here makes it finer.
 * Nothing of an answer is kept on the phone or written in a log.
 *
 * Somebody doing a sport this version of the app does not know (a newer
 * API) is left out of the answer, alone: the others stay on the map. A dot
 * wrong in any other way is still no answer at all.
 */

export type LiveMapApi = {
  baseUrl: string;
  token: string;
  fetchFn?: typeof fetch;
  key?: string | null;
};

/** The part of the map on screen, in degrees as the map gives them. */
export type LiveMapBox = {
  south: number;
  west: number;
  north: number;
  east: number;
};

/** Degrees in a request: about a metre, finer says nothing more. */
const DECIMALS = 5;

function round(degrees: number): number {
  const scale = 10 ** DECIMALS;
  return Math.round(degrees * scale) / scale;
}

/** A longitude brought back between -180 and 180. */
function wrapped(lon: number): number {
  const turned = ((((lon + 180) % 360) + 360) % 360) - 180;
  // 180 stays the east edge, not the west one.
  return turned === -180 && lon > 0 ? 180 : turned;
}

/**
 * The box as the API takes it, or null when it is no box. A map that shows
 * the world more than once asks for all of it; one moved past the 180°
 * meridian asks for a box across it (`west` greater than `east`).
 */
export function boxOf(box: LiveMapBox): LiveMapBox | null {
  const { south, west, north, east } = box;
  if (![south, west, north, east].every((one) => Number.isFinite(one))) {
    return null;
  }
  const low = round(Math.max(-90, south));
  const high = round(Math.min(90, north));
  if (low >= high || east <= west) {
    return null;
  }
  if (east - west >= 360) {
    return { south: low, west: -180, north: high, east: 180 };
  }
  return {
    south: low,
    west: round(wrapped(west)),
    north: high,
    east: round(wrapped(east)),
  };
}

function options(api: LiveMapApi) {
  return { fetchFn: api.fetchFn, key: api.key };
}

/** GET /me/live-map: who may see the account on the map; "nobody" until
 * the person chooses. */
export function fetchLiveMapPref(
  api: LiveMapApi,
): Promise<AccountOutcome<LiveMapPref>> {
  return ask(
    api.baseUrl,
    "/me/live-map",
    { method: "GET", token: api.token },
    isLiveMapPref,
    options(api),
  );
}

/** PUT /me/live-map: `adult` only when «I am 18 or older» was said now, for
 * "everyone"; the API answers 422 to "everyone" without it, now or before. */
export function saveLiveMapPref(
  api: LiveMapApi,
  audience: LiveMapAudience,
  adult = false,
): Promise<AccountOutcome<LiveMapPref>> {
  const body: LiveMapPrefRequest = adult ? { audience, adult: true } : { audience };
  return ask(
    api.baseUrl,
    "/me/live-map",
    { method: "PUT", body, token: api.token },
    isLiveMapPref,
    options(api),
  );
}

/** PUT /me/live-shares/{id}/map: one's own live, going on, on the map.
 * `madeForMap` only for a live the app has just made by itself, for the map:
 * «Nobody» takes that one back, and leaves one the person started. */
export function putLiveOnMap(
  api: LiveMapApi,
  shareId: string,
  madeForMap = false,
): Promise<AccountOutcome<null>> {
  const body: LiveMapShareRequest | undefined = madeForMap
    ? { made_for_map: true }
    : undefined;
  return ask(
    api.baseUrl,
    `/me/live-shares/${encodeURIComponent(shareId)}/map`,
    { method: "PUT", body, token: api.token },
    isNothing,
    options(api),
  );
}

/** DELETE /me/live-shares/{id}/map: off the map; the live goes on. */
export function takeLiveOffMap(
  api: LiveMapApi,
  shareId: string,
): Promise<AccountOutcome<null>> {
  return ask(
    api.baseUrl,
    `/me/live-shares/${encodeURIComponent(shareId)}/map`,
    { method: "DELETE", token: api.token },
    isNothing,
    options(api),
  );
}

/** How long GET /live-map may take before it counts as no network: under
 * the time between two of them (LIVE_MAP_VIEW_EVERY_S), so that one that
 * stays silent is known to have failed before the next one leaves, and long
 * enough for a slow network to answer. */
export const VIEW_TIMEOUT_MS = 20_000;

/** GET /live-map: who is in `box`, as the one who asks may see them,
 * without who does a sport the app does not know; cut after
 * VIEW_TIMEOUT_MS. Null when `box` is no box: nothing is asked. */
export function fetchLiveMap(
  api: LiveMapApi,
  box: LiveMapBox,
): Promise<AccountOutcome<LiveMapView>> | null {
  const asked = boxOf(box);
  if (asked === null) {
    return null;
  }
  const query = `south=${asked.south}&west=${asked.west}&north=${asked.north}&east=${asked.east}`;
  const cut = new AbortController();
  const timer = setTimeout(() => cut.abort(), VIEW_TIMEOUT_MS);
  const { fetchFn = fetch } = api;
  return ask(
    api.baseUrl,
    `/live-map?${query}`,
    { method: "GET", token: api.token },
    isLiveMapAnswer,
    {
      ...options(api),
      // Sooner than the limit `ask` gives a request of the account.
      fetchFn: (input, init) => fetchFn(input, { ...init, signal: cut.signal }),
    },
  )
    .finally(() => clearTimeout(timer))
    .then((answer) =>
      answer.kind === "ok"
        ? {
            kind: "ok",
            value: {
              dots: answer.value.dots.filter(isLiveMapDot),
              more: answer.value.more,
            },
          }
        : answer,
    );
}

function isNothing(body: unknown, status: number): body is null {
  return status === 204 && body === null;
}

function isAudience(value: unknown): value is LiveMapAudience {
  return (LIVE_MAP_AUDIENCES as readonly unknown[]).includes(value);
}

export function isLiveMapPref(body: unknown): body is LiveMapPref {
  return (
    isRecord(body) &&
    isAudience(body.audience) &&
    typeof body.adult_confirmed === "boolean"
  );
}

const isNumberOrNothing = isNullable(isFiniteNumber);
const isStringOrNothing = isNullable(isString);

/** A dot whose sport may be one the app does not know yet. */
type DotOfAnySport = Omit<LiveMapDot, "activity"> & { activity: string };

function isDotOfAnySport(value: unknown): value is DotOfAnySport {
  return (
    isRecord(value) &&
    isPerson(value.person) &&
    isString(value.activity) &&
    (value.state === "live" || value.state === "paused") &&
    isFiniteNumber(value.lat) &&
    isFiniteNumber(value.lon) &&
    Math.abs(value.lat) <= 90 &&
    Math.abs(value.lon) <= 180 &&
    typeof value.exact === "boolean" &&
    typeof value.mine === "boolean" &&
    isStringOrNothing(value.share_id) &&
    (value.distance_m === undefined || isNumberOrNothing(value.distance_m)) &&
    (value.duration_s === undefined || isNumberOrNothing(value.duration_s))
  );
}

export function isLiveMapDot(value: unknown): value is LiveMapDot {
  return (
    isDotOfAnySport(value) &&
    (RUN_ACTIVITIES as readonly string[]).includes(value.activity)
  );
}

const isDotsOfAnySport = isArrayOf(isDotOfAnySport);

/** What GET /live-map answers, as it comes: every dot a dot, whatever its
 * sport. `fetchLiveMap` keeps the ones the app can draw. */
function isLiveMapAnswer(
  body: unknown,
): body is { dots: DotOfAnySport[]; more: boolean } {
  return (
    isRecord(body) && isDotsOfAnySport(body.dots) && typeof body.more === "boolean"
  );
}

const isDots = isArrayOf(isLiveMapDot);

export function isLiveMapView(body: unknown): body is LiveMapView {
  return isRecord(body) && isDots(body.dots) && typeof body.more === "boolean";
}
