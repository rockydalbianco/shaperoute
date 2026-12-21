import type { IndoorMatch, IndoorMatchRequest } from "@shaperoute/shared-types";
import { INDOOR_MATCH_SPORTS } from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * A match indoors on the API (TASK-552 part B6a/B6b, ADR-0436): a run of
 * football or five-a-side without a track, its metres estimated from the
 * steps Health counted, or 0. The body is
 * packages/shared-types/fixtures/indoor-match.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isCount(value: unknown): boolean {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isOptionalCount(value: unknown): boolean {
  return value === undefined || isCount(value);
}

export function isIndoorMatch(body: unknown): body is IndoorMatch {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const item = body as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    (INDOOR_MATCH_SPORTS as readonly unknown[]).includes(item.activity) &&
    typeof item.started_at === "string" &&
    isCount(item.duration_s) &&
    isCount(item.distance_m) &&
    isOptionalCount(item.heart_avg_bpm) &&
    isOptionalCount(item.heart_max_bpm) &&
    (item.heart_shown === undefined || typeof item.heart_shown === "boolean")
  );
}

function indoorPath(key: string): string {
  return `/me/indoor-matches/${encodeURIComponent(key)}`;
}

/** PUT /me/indoor-matches/{key}: the run saved; the same again gives it
 * back as it was. 422 for a body the API will not take (too long, too
 * fast), 409 for the key of another run. */
export function saveIndoorMatchOnApi(
  baseUrl: string,
  token: string,
  key: string,
  request: IndoorMatchRequest,
  options: Options = {},
): Promise<AccountOutcome<IndoorMatch>> {
  return ask(
    baseUrl,
    indoorPath(key),
    { method: "PUT", body: request, token },
    isIndoorMatch,
    options,
  );
}

/** GET /me/indoor-matches/{key}: the run as its owner sees it; 404 for a
 * key that is not one. */
export function fetchIndoorMatch(
  baseUrl: string,
  token: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<IndoorMatch>> {
  return ask(
    baseUrl,
    indoorPath(key),
    { method: "GET", token },
    isIndoorMatch,
    options,
  );
}
