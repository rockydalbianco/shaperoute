import {
  GOLF_HOLE_COUNTS,
  type GolfRound,
  type GolfRoundList,
  type GolfRoundRequest,
  type GolfRoundRow,
  type GolfScore,
} from "@shaperoute/shared-types/src/golf";

import { type AccountOutcome, ask } from "./accounts";
import { isFiniteNumber } from "./guards";

/**
 * A round of golf on the API (TASK-552 parts C1 and C3, ADR-0436,
 * docs/API.md «Golf round»): what a round has besides its run, which the
 * API must have first. Its own endpoints. The bodies are
 * packages/shared-types/fixtures/golf-round-request.json, golf-round.json
 * and golf-round-list.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const isCount = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;
const isWhole = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value);
const isTextOrNull = (value: unknown) => value === null || typeof value === "string";
const isHoleCount = (value: unknown) =>
  (GOLF_HOLE_COUNTS as readonly unknown[]).includes(value);

export function isGolfScore(value: unknown): value is GolfScore {
  return (
    isObject(value) &&
    isCount(value.holes_played) &&
    typeof value.finished === "boolean" &&
    isCount(value.strokes) &&
    isCount(value.par) &&
    isWhole(value.to_par) &&
    isCount(value.putts) &&
    isCount(value.fairways_hit) &&
    isCount(value.fairways) &&
    isCount(value.greens_in_regulation) &&
    isCount(value.birdies_or_better) &&
    isCount(value.pars) &&
    isCount(value.bogeys) &&
    isCount(value.double_bogeys_or_worse)
  );
}

function isSavedHole(value: unknown): boolean {
  return (
    isObject(value) &&
    isCount(value.number) &&
    isCount(value.par) &&
    isCount(value.strokes) &&
    isCount(value.putts) &&
    (value.fairway_hit === null || typeof value.fairway_hit === "boolean") &&
    typeof value.green_in_regulation === "boolean"
  );
}

export function isGolfRound(body: unknown): body is GolfRound {
  return (
    isObject(body) &&
    typeof body.id === "string" &&
    isHoleCount(body.holes_count) &&
    isTextOrNull(body.course_name) &&
    isTextOrNull(body.course_osm) &&
    Array.isArray(body.holes) &&
    body.holes.every(isSavedHole) &&
    isGolfScore(body.score) &&
    typeof body.updated_at === "string"
  );
}

function golfRoundPath(key: string): string {
  return `/me/golf-rounds/${encodeURIComponent(key)}`;
}

/** PUT /me/golf-rounds/{key}: the round of a run the API has; sent again
 * it takes the place of the one before. 404 for a run it does not have, or
 * of another sport (or from an API that has no rounds yet); 422 for a body
 * it will not take. */
export function saveGolfRoundOnApi(
  baseUrl: string,
  token: string,
  key: string,
  request: GolfRoundRequest,
  options: Options = {},
): Promise<AccountOutcome<GolfRound>> {
  return ask(
    baseUrl,
    golfRoundPath(key),
    { method: "PUT", body: request, token },
    isGolfRound,
    options,
  );
}

/** GET /me/golf-rounds/{key}: the round as its owner sees it; 404 for none. */
export function fetchGolfRound(
  baseUrl: string,
  token: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<GolfRound>> {
  return ask(
    baseUrl,
    golfRoundPath(key),
    { method: "GET", token },
    isGolfRound,
    options,
  );
}

export function isGolfRoundRow(value: unknown): value is GolfRoundRow {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    typeof value.started_at === "string" &&
    isFiniteNumber(value.distance_m) &&
    isFiniteNumber(value.duration_s) &&
    typeof value.indoor === "boolean" &&
    (value.holes_count === null || isHoleCount(value.holes_count)) &&
    isTextOrNull(value.course_name) &&
    (value.score === null || isGolfScore(value.score))
  );
}

export function isGolfRoundList(body: unknown): body is GolfRoundList {
  if (!isObject(body) || !isObject(body.totals) || !isObject(body.bests)) {
    return false;
  }
  const { totals, bests } = body;
  const best = bests.best;
  return (
    typeof body.from === "string" &&
    typeof body.to === "string" &&
    Array.isArray(body.rounds) &&
    body.rounds.every(isGolfRoundRow) &&
    isCount(totals.rounds) &&
    isCount(totals.holes_played) &&
    isCount(totals.birdies_or_better) &&
    isCount(totals.pars) &&
    isCount(totals.bogeys) &&
    isFiniteNumber(totals.distance_m) &&
    (bests.holes_count === null || isHoleCount(bests.holes_count)) &&
    (best === null ||
      (isObject(best) &&
        typeof best.id === "string" &&
        isCount(best.strokes) &&
        isWhole(best.to_par))) &&
    (bests.average_to_par === null || isFiniteNumber(bests.average_to_par))
  );
}

/** GET /me/golf-rounds: the account's rounds that began between two days,
 * both counted, the latest first; their totals and bests. */
export function fetchGolfRoundList(
  baseUrl: string,
  token: string,
  from: string,
  to: string,
  options: Options = {},
): Promise<AccountOutcome<GolfRoundList>> {
  const query = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  return ask(
    baseUrl,
    `/me/golf-rounds?${query}`,
    { method: "GET", token },
    isGolfRoundList,
    options,
  );
}
