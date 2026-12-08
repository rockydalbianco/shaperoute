import {
  MATCH_FORMATS,
  MATCH_HEAT_COLUMNS,
  MATCH_HEAT_ROWS,
  MATCH_SPORTS,
  type MatchPitch,
  type MatchPost,
  PITCH_SOURCES,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";
import {
  isArrayOf,
  isFiniteNumber,
  isNonNegativeNumber,
  isNullable,
  isRecord,
  isString,
} from "./guards";

/**
 * The match of a post on the API (TASK-552 part G1, ADR-0436, part 0
 * choice 11): GET /drawings/{id}/match, the score, the teams, the minutes
 * of the player's goals and, outdoors, the pitch with its heat map, for
 * whoever sees the post. The body is
 * packages/shared-types/fixtures/match-post.json.
 */

type Options = { fetchFn?: typeof fetch };

function isMinute(value: unknown): value is number | null {
  return value === null || (Number.isInteger(value) && (value as number) >= 1);
}

function isCorner(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    isFiniteNumber(value[0]) &&
    isFiniteNumber(value[1])
  );
}

function isPitch(value: unknown): value is MatchPitch {
  return (
    isRecord(value) &&
    Array.isArray(value.corners) &&
    value.corners.length === 4 &&
    value.corners.every(isCorner) &&
    (PITCH_SOURCES as readonly unknown[]).includes(value.source)
  );
}

function isHeat(value: unknown): value is number[] {
  return (
    isArrayOf(isNonNegativeNumber)(value) &&
    value.length === MATCH_HEAT_COLUMNS * MATCH_HEAT_ROWS
  );
}

const isText = isNullable(isString);

export function isMatchPost(body: unknown): body is MatchPost {
  return (
    isRecord(body) &&
    (MATCH_SPORTS as readonly unknown[]).includes(body.activity) &&
    typeof body.indoor === "boolean" &&
    (body.format === null ||
      (MATCH_FORMATS as readonly unknown[]).includes(body.format)) &&
    isText(body.team) &&
    isText(body.opponent) &&
    Number.isInteger(body.score_us) &&
    (body.score_us as number) >= 0 &&
    Number.isInteger(body.score_them) &&
    (body.score_them as number) >= 0 &&
    Array.isArray(body.goals) &&
    body.goals.every(isMinute) &&
    isNullable(isPitch)(body.pitch) &&
    isNullable(isHeat)(body.heat)
  );
}

/** GET /drawings/{id}/match: the match of a post; 404 for a post not seen,
 * of an app that does not read it, or of a run without its match. */
export function fetchMatchPost(
  baseUrl: string,
  token: string,
  drawingId: string,
  options: Options = {},
): Promise<AccountOutcome<MatchPost>> {
  return ask(
    baseUrl,
    `/drawings/${encodeURIComponent(drawingId)}/match`,
    { method: "GET", token },
    isMatchPost,
    options,
  );
}
