import type { Activity, LatLon } from "@shaperoute/shared-types";

import { apiKey, keyHeaders } from "../api/apiUrl";
import { nearParams } from "../places/photon";
import {
  activityParam,
  isRecommendedList,
  measuredFrom,
  type RecommendedRoute,
} from "./recommendedRoutes";

/**
 * The catalogue's routes of the shapes of the season (TASK-595, ADR-0461):
 * GET /recommended-routes with `shape`, one request for each shape or word
 * (a word in capitals, as the catalogue has it). The API does not change.
 */

/** As far as the API looks (its MAX_RADIUS_M): a town near a city of the
 * catalogue still has its shapes, the distance on the card. */
export const SEASON_RADIUS_M = 50_000;
/** The cards of the row, before «Draw it near me». */
export const MOST_SEASON_CARDS = 8;

type Options = {
  fetchFn?: typeof fetch;
  key?: string | null;
  signal?: AbortSignal;
  activity?: Activity;
};

export function seasonUrl(
  baseUrl: string,
  near: LatLon,
  figure: string,
  activity: Activity = "running",
): string {
  return (
    `${baseUrl}/recommended-routes?${nearParams(near)}&radius_m=${SEASON_RADIUS_M}` +
    `&shape=${encodeURIComponent(figure)}${activityParam(activity)}`
  );
}

/** The best of each figure first, then the second of each, and so on, each
 * route once, up to `most`. */
export function interleaved(
  lists: readonly (readonly RecommendedRoute[])[],
  most: number = MOST_SEASON_CARDS,
): RecommendedRoute[] {
  const seen = new Set<string>();
  const out: RecommendedRoute[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let turn = 0; turn < longest && out.length < most; turn += 1) {
    for (const list of lists) {
      const route = list[turn];
      if (route !== undefined && !seen.has(route.id) && out.length < most) {
        seen.add(route.id);
        out.push(route);
      }
    }
  }
  return out;
}

async function oneFigure(
  baseUrl: string,
  near: LatLon,
  figure: string,
  { fetchFn = fetch, key = apiKey(), signal, activity }: Options,
): Promise<RecommendedRoute[]> {
  try {
    const response = await fetchFn(seasonUrl(baseUrl, near, figure, activity), {
      headers: keyHeaders(key),
      signal,
    });
    const body: unknown = await response.json();
    return response.ok && isRecommendedList(body)
      ? measuredFrom(
          near,
          // Only what was asked for: a list of another shape is none.
          body.routes.filter((r) => r.shape === figure || r.word === figure),
        )
      : [];
  } catch {
    return [];
  }
}

/** The routes of `figures` near `near`, the best of each first. A figure
 * that fails has none. Never throws. */
export async function fetchSeason(
  baseUrl: string,
  near: LatLon,
  figures: readonly string[],
  options: Options = {},
): Promise<RecommendedRoute[]> {
  const lists = await Promise.all(
    figures.map((figure) => oneFigure(baseUrl, near, figure, options)),
  );
  return interleaved(lists);
}
