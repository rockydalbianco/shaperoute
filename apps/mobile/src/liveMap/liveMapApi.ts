import {
  LIVE_MAP_AUDIENCES,
  type LiveMapAudience,
  type LiveMapDot,
  type LiveMapPref,
  type LiveMapPrefRequest,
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

/** PUT /me/live-shares/{id}/map: one's own live, going on, on the map. */
export function putLiveOnMap(
  api: LiveMapApi,
  shareId: string,
): Promise<AccountOutcome<null>> {
  return ask(
    api.baseUrl,
    `/me/live-shares/${encodeURIComponent(shareId)}/map`,
    { method: "PUT", token: api.token },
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

/** GET /live-map: who is in `box`, as the one who asks may see them. Null
 * when `box` is no box: nothing is asked. */
export function fetchLiveMap(
  api: LiveMapApi,
  box: LiveMapBox,
): Promise<AccountOutcome<LiveMapView>> | null {
  const asked = boxOf(box);
  if (asked === null) {
    return null;
  }
  const query = `south=${asked.south}&west=${asked.west}&north=${asked.north}&east=${asked.east}`;
  return ask(
    api.baseUrl,
    `/live-map?${query}`,
    { method: "GET", token: api.token },
    isLiveMapView,
    options(api),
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

export function isLiveMapDot(value: unknown): value is LiveMapDot {
  return (
    isRecord(value) &&
    isPerson(value.person) &&
    (RUN_ACTIVITIES as readonly unknown[]).includes(value.activity) &&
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

const isDots = isArrayOf(isLiveMapDot);

export function isLiveMapView(body: unknown): body is LiveMapView {
  return isRecord(body) && isDots(body.dots) && typeof body.more === "boolean";
}
