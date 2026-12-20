import {
  INDOOR_COURT_MATCH_SPORTS,
  type IndoorCourtMatch,
  type IndoorCourtMatchRequest,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * A match of basketball, tennis or padel indoors on the API (TASK-552 parts
 * D1b and D1b-A, ADR-0436, docs/API.md): its run without a track, its
 * metres estimated from the steps Health counted, or 0, on endpoints of its
 * own beside football's (indoorMatches.ts). Its match then goes with
 * PUT /me/court-matches/{key} (courtMatches.ts). The body is
 * packages/shared-types/fixtures/indoor-court-match-request.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isCount(value: unknown): boolean {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isOptionalCount(value: unknown): boolean {
  return value === undefined || isCount(value);
}

export function isIndoorCourtMatch(body: unknown): body is IndoorCourtMatch {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const item = body as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    (INDOOR_COURT_MATCH_SPORTS as readonly unknown[]).includes(item.activity) &&
    typeof item.started_at === "string" &&
    isCount(item.duration_s) &&
    isCount(item.distance_m) &&
    isOptionalCount(item.heart_avg_bpm) &&
    isOptionalCount(item.heart_max_bpm) &&
    (item.heart_shown === undefined || typeof item.heart_shown === "boolean")
  );
}

function indoorCourtPath(key: string): string {
  return `/me/indoor-court-matches/${encodeURIComponent(key)}`;
}

/** PUT /me/indoor-court-matches/{key}: the run saved; the same again gives
 * it back as it was. 422 for a body the API will not take, 409 for the key
 * of another run, 404 from an API without these endpoints yet. */
export function saveIndoorCourtMatchOnApi(
  baseUrl: string,
  token: string,
  key: string,
  request: IndoorCourtMatchRequest,
  options: Options = {},
): Promise<AccountOutcome<IndoorCourtMatch>> {
  return ask(
    baseUrl,
    indoorCourtPath(key),
    { method: "PUT", body: request, token },
    isIndoorCourtMatch,
    options,
  );
}

/** GET /me/indoor-court-matches/{key}: the run as its owner sees it; 404 for
 * a key that is not one. */
export function fetchIndoorCourtMatch(
  baseUrl: string,
  token: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<IndoorCourtMatch>> {
  return ask(
    baseUrl,
    indoorCourtPath(key),
    { method: "GET", token },
    isIndoorCourtMatch,
    options,
  );
}
