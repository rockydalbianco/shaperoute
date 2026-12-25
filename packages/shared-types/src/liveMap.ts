/**
 * The Live map (TASK-592, ADR-0456, docs/API.md «Live map»): who is active
 * now, as dots on a map, only for who turned it on. Mirrors
 * services/api/shaperoute_api/live_map.py.
 */

import type { Person, RunActivity } from "./index.ts";

/** Who may see the account on the Live map; "nobody" is the start. */
export const LIVE_MAP_AUDIENCES = ["nobody", "followers", "everyone"] as const;
export type LiveMapAudience = (typeof LIVE_MAP_AUDIENCES)[number];

/** Who does not follow sees the centre of a cell this wide, in metres. */
export const LIVE_MAP_CELL_M = 500;
/** And nothing while the owner is this near where the share began. */
export const LIVE_MAP_HIDDEN_START_M = 500;
/** A stranger's dot moves at most this often. */
export const LIVE_MAP_STRANGER_EVERY_S = 60;
/** A share silent for this long leaves the map. */
export const LIVE_MAP_STALE_AFTER_S = 600;
/** Dots in one answer; beyond them `more` is true. */
export const LIVE_MAP_DOTS_MAX = 200;
/** The app asks this often, and when the map moves; at most
 * LIVE_MAP_VIEWS_PER_MINUTE_MAX requests a minute. */
export const LIVE_MAP_VIEW_EVERY_S = 30;
export const LIVE_MAP_VIEWS_PER_MINUTE_MAX = 30;

/** PUT /me/live-map: fixtures/live-map-pref-request.json. "everyone" is
 * refused (422) until `adult` was sent true once. */
export interface LiveMapPrefRequest {
  audience: LiveMapAudience;
  /** «I am 18 or older», said now; default false. Kept from the first time. */
  adult?: boolean;
}

/** GET and PUT /me/live-map: fixtures/live-map-pref.json. */
export interface LiveMapPref {
  audience: LiveMapAudience;
  adult_confirmed: boolean;
}

/** PUT /me/live-shares/{id}/map: fixtures/live-map-share-request.json. A
 * live the person started goes without a body. */
export interface LiveMapShareRequest {
  /** The app has just made this live by itself, for the map: «Nobody»
   * takes it back. Default false: the person's own, only taken off the
   * map. */
  made_for_map?: boolean;
}

/** Somebody active now. */
export interface LiveMapDot {
  person: Person;
  activity: RunActivity;
  state: "live" | "paused";
  /** The last point the phone sent when `exact`; otherwise the centre of a
   * cell LIVE_MAP_CELL_M wide. */
  lat: number;
  lon: number;
  /** True for the owner and its followers. */
  exact: boolean;
  mine: boolean;
  /** GET /live-shares/{id} shows it; null for who may not open it. */
  share_id: string | null;
  /** The numbers of now, for the owner and its followers only; null for
   * anybody else (the user's choice 18), whose `state` is always live. */
  distance_m?: number | null;
  duration_s?: number | null;
}

/** GET /live-map?south=&west=&north=&east=: fixtures/live-map.json. */
export interface LiveMapView {
  dots: LiveMapDot[];
  /** More people in the box than one answer holds: zoom in. */
  more: boolean;
}
