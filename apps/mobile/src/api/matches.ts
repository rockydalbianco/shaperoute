import {
  MATCH_SPORTS,
  type Match,
  type MatchList,
  type MatchRequest,
  type MatchRow,
  type MatchSport,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * A football or five-a-side match on the API (TASK-552 part B2/B3,
 * ADR-0436, docs/API.md «Match»): what a match has besides its run, which
 * the API must have first. The body is
 * packages/shared-types/fixtures/match.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isCount(value: unknown): boolean {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function isMatch(body: unknown): body is Match {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const { id, activity, score_us, score_them, halves, events } = body as Record<
    string,
    unknown
  >;
  return (
    typeof id === "string" &&
    (MATCH_SPORTS as readonly unknown[]).includes(activity) &&
    isCount(score_us) &&
    isCount(score_them) &&
    Array.isArray(halves) &&
    Array.isArray(events)
  );
}

function matchPath(key: string): string {
  return `/me/matches/${encodeURIComponent(key)}`;
}

/** PUT /me/matches/{key}: the match of a run the API has; sent again it
 * takes the place of the one before. 404 for a run it does not have, or of
 * another sport; 422 for a body it will not take. */
export function saveMatchOnApi(
  baseUrl: string,
  token: string,
  key: string,
  request: MatchRequest,
  options: Options = {},
): Promise<AccountOutcome<Match>> {
  return ask(
    baseUrl,
    matchPath(key),
    { method: "PUT", body: request, token },
    isMatch,
    options,
  );
}

/** GET /me/matches/{key}: the match as its owner sees it; 404 for none. */
export function fetchMatch(
  baseUrl: string,
  token: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<Match>> {
  return ask(baseUrl, matchPath(key), { method: "GET", token }, isMatch, options);
}

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const isTextOrNull = (value: unknown) => value === null || typeof value === "string";
const isCountOrNull = (value: unknown) => value === null || isCount(value);

export function isMatchRow(value: unknown): value is MatchRow {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.started_at === "string" &&
    isNumber(row.distance_m) &&
    isNumber(row.duration_s) &&
    isTextOrNull(row.team) &&
    isTextOrNull(row.opponent) &&
    isCountOrNull(row.score_us) &&
    isCountOrNull(row.score_them) &&
    isCount(row.goals) &&
    isCount(row.assists)
  );
}

export function isMatchList(body: unknown): body is MatchList {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const list = body as Record<string, unknown>;
  const totals = list.totals as Record<string, unknown> | null | undefined;
  return (
    (MATCH_SPORTS as readonly unknown[]).includes(list.activity) &&
    typeof list.from === "string" &&
    typeof list.to === "string" &&
    Array.isArray(list.matches) &&
    list.matches.every(isMatchRow) &&
    typeof totals === "object" &&
    totals !== null &&
    isCount(totals.played) &&
    typeof list.records === "object" &&
    list.records !== null
  );
}

/** GET /me/matches (TASK-552 part B4a): the account's runs of `sport` that
 * began between two days, both counted, each with its match when it has
 * one, the latest first; their totals and records. */
export function fetchMatchList(
  baseUrl: string,
  token: string,
  sport: MatchSport,
  from: string,
  to: string,
  options: Options = {},
): Promise<AccountOutcome<MatchList>> {
  const query = [
    `sport=${encodeURIComponent(sport)}`,
    `from=${encodeURIComponent(from)}`,
    `to=${encodeURIComponent(to)}`,
  ].join("&");
  return ask(
    baseUrl,
    `/me/matches?${query}`,
    { method: "GET", token },
    isMatchList,
    options,
  );
}
