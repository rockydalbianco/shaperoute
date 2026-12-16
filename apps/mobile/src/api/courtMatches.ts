import {
  COURT_SPORTS,
  type CourtMatch,
  type CourtMatchList,
  type CourtMatchRequest,
  type CourtMatchRow,
  type CourtSport,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";
import { isFiniteNumber } from "./guards";

/**
 * A basketball, tennis or padel match on the API (TASK-552 parts D1, H1 and
 * D2a, ADR-0436, docs/API.md «Court match»): what such a match has besides
 * its run, which the API must have first. Its own endpoints, beside those
 * of football and five-a-side (matches.ts). The bodies are
 * packages/shared-types/fixtures/court-match-request-basketball.json and
 * court-match-list.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isCount(value: unknown): boolean {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const isTextOrNull = (value: unknown) => value === null || typeof value === "string";
const isCountOrNull = (value: unknown) => value === null || isCount(value);
const isCourtSport = (value: unknown) =>
  (COURT_SPORTS as readonly unknown[]).includes(value);

/** The taps counted, a number a kind; a kind this app does not know is
 * carried and never shown. */
function isTaps(value: unknown): boolean {
  return isObject(value) && Object.values(value).every(isCount);
}

function isSetsOrNull(value: unknown): boolean {
  return (
    value === null ||
    (Array.isArray(value) &&
      value.every(
        (set: unknown) => isObject(set) && isCount(set.us) && isCount(set.them),
      ))
  );
}

export function isCourtMatch(body: unknown): body is CourtMatch {
  if (!isObject(body)) {
    return false;
  }
  return (
    typeof body.id === "string" &&
    isCourtSport(body.activity) &&
    isCount(body.score_us) &&
    isCount(body.score_them) &&
    Array.isArray(body.periods) &&
    Array.isArray(body.events) &&
    isSetsOrNull(body.sets)
  );
}

function courtMatchPath(key: string): string {
  return `/me/court-matches/${encodeURIComponent(key)}`;
}

/** PUT /me/court-matches/{key}: the match of a run the API has; sent again
 * it takes the place of the one before. 404 for a run it does not have, or
 * of another sport (or from an API that has no such matches yet); 422 for a
 * body it will not take. */
export function saveCourtMatchOnApi(
  baseUrl: string,
  token: string,
  key: string,
  request: CourtMatchRequest,
  options: Options = {},
): Promise<AccountOutcome<CourtMatch>> {
  return ask(
    baseUrl,
    courtMatchPath(key),
    { method: "PUT", body: request, token },
    isCourtMatch,
    options,
  );
}

/** GET /me/court-matches/{key}: the match as its owner sees it; 404 for
 * none. */
export function fetchCourtMatch(
  baseUrl: string,
  token: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<CourtMatch>> {
  return ask(
    baseUrl,
    courtMatchPath(key),
    { method: "GET", token },
    isCourtMatch,
    options,
  );
}

export function isCourtMatchRow(value: unknown): value is CourtMatchRow {
  if (!isObject(value)) {
    return false;
  }
  return (
    typeof value.id === "string" &&
    typeof value.started_at === "string" &&
    isFiniteNumber(value.distance_m) &&
    isFiniteNumber(value.duration_s) &&
    isTextOrNull(value.team) &&
    isTextOrNull(value.opponent) &&
    isCountOrNull(value.score_us) &&
    isCountOrNull(value.score_them) &&
    isSetsOrNull(value.sets) &&
    isTaps(value.taps) &&
    isCountOrNull(value.points)
  );
}

function isRecordOrNull(value: unknown): boolean {
  return (
    value === null ||
    (isObject(value) && typeof value.id === "string" && isFiniteNumber(value.value))
  );
}

export function isCourtMatchList(body: unknown): body is CourtMatchList {
  if (!isObject(body)) {
    return false;
  }
  const { totals, records } = body;
  return (
    isCourtSport(body.activity) &&
    typeof body.from === "string" &&
    typeof body.to === "string" &&
    Array.isArray(body.matches) &&
    body.matches.every(isCourtMatchRow) &&
    isObject(totals) &&
    isCount(totals.played) &&
    isCount(totals.wins) &&
    isTaps(totals.taps) &&
    isCountOrNull(totals.points) &&
    isFiniteNumber(totals.distance_m) &&
    isObject(records) &&
    isRecordOrNull(records.points) &&
    isRecordOrNull(records.distance)
  );
}

/** GET /me/court-matches: the account's runs of `sport` that began between
 * two days, both counted, each with its match when it has one, the latest
 * first; their totals and records. */
export function fetchCourtMatchList(
  baseUrl: string,
  token: string,
  sport: CourtSport,
  from: string,
  to: string,
  options: Options = {},
): Promise<AccountOutcome<CourtMatchList>> {
  const query = [
    `sport=${encodeURIComponent(sport)}`,
    `from=${encodeURIComponent(from)}`,
    `to=${encodeURIComponent(to)}`,
  ].join("&");
  return ask(
    baseUrl,
    `/me/court-matches?${query}`,
    { method: "GET", token },
    isCourtMatchList,
    options,
  );
}
