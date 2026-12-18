import {
  COURT_FORMATS,
  COURT_GAMES_MAX,
  COURT_SCORE_MAX,
  COURT_SPORTS,
  type CourtMatchPost,
  type CourtSet,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";
import { isArrayOf, isNullable, isRecord, isString } from "./guards";

/**
 * The match of a basketball, tennis or padel post on the API (TASK-552
 * part L, ADR-0436): GET /drawings/{id}/court-match, the score, the teams,
 * the sets of tennis and padel and the player's own points of basketball,
 * for whoever sees the post. The body is
 * packages/shared-types/fixtures/court-match-post.json.
 */

type Options = { fetchFn?: typeof fetch };

function isWhole(value: unknown, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
}

function isSet(value: unknown): value is CourtSet {
  return (
    isRecord(value) &&
    isWhole(value.us, COURT_GAMES_MAX) &&
    isWhole(value.them, COURT_GAMES_MAX)
  );
}

const isText = isNullable(isString);

export function isCourtMatchPost(body: unknown): body is CourtMatchPost {
  return (
    isRecord(body) &&
    (COURT_SPORTS as readonly unknown[]).includes(body.activity) &&
    typeof body.indoor === "boolean" &&
    (body.format === null ||
      (COURT_FORMATS as readonly unknown[]).includes(body.format)) &&
    isText(body.team) &&
    isText(body.opponent) &&
    isWhole(body.score_us, COURT_SCORE_MAX) &&
    isWhole(body.score_them, COURT_SCORE_MAX) &&
    isNullable(isArrayOf(isSet))(body.sets) &&
    (body.points === null || isWhole(body.points, COURT_SCORE_MAX))
  );
}

/** GET /drawings/{id}/court-match: the match of a post; 404 for a post not
 * seen, of an app that does not read it, or of a run without its match. */
export function fetchCourtMatchPost(
  baseUrl: string,
  token: string,
  drawingId: string,
  options: Options = {},
): Promise<AccountOutcome<CourtMatchPost>> {
  return ask(
    baseUrl,
    `/drawings/${encodeURIComponent(drawingId)}/court-match`,
    { method: "GET", token },
    isCourtMatchPost,
    options,
  );
}
