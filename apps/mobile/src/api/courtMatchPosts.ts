import {
  COURT_FORMATS,
  COURT_GAMES_MAX,
  COURT_HEAT_ZONE_MAX_S,
  COURT_HEAT_ZONES,
  COURT_SCORE_MAX,
  COURT_SPORTS,
  type CourtMatchPost,
  type CourtSet,
  PITCH_SOURCES,
  READS_COURT_HEAT,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";
import { isArrayOf, isFiniteNumber, isNullable, isRecord, isString } from "./guards";
import { READS_HEADER } from "./reads";

/**
 * The match of a basketball, tennis or padel post on the API (TASK-552
 * part L, ADR-0436): GET /drawings/{id}/court-match, the score, the teams,
 * the sets of tennis and padel and the player's own points of basketball,
 * for whoever sees the post; with READS_COURT_HEAT said (part J1), the
 * court and its heat map when the match keeps them. The body is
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

function isCorner(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    isFiniteNumber(value[0]) &&
    isFiniteNumber(value[1])
  );
}

function isCourt(value: unknown): boolean {
  return (
    isRecord(value) &&
    Array.isArray(value.corners) &&
    value.corners.length === 4 &&
    value.corners.every(isCorner) &&
    (PITCH_SOURCES as readonly unknown[]).includes(value.source)
  );
}

/** Part J1: none, the court alone (kept without its heat map, padel's
 * too), or the court with its heat map of the sport's zones; never a heat
 * map without its court. */
function isCourtHeat(body: Record<string, unknown>): boolean {
  if (body.court === undefined) {
    return body.heat === undefined;
  }
  if (!isCourt(body.court)) {
    return false;
  }
  if (body.heat === undefined) {
    return true;
  }
  const zones = (COURT_HEAT_ZONES as Record<string, number>)[String(body.activity)];
  return (
    zones !== undefined &&
    Array.isArray(body.heat) &&
    body.heat.length === zones &&
    body.heat.every((s) => isWhole(s, COURT_HEAT_ZONE_MAX_S))
  );
}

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
    (body.points === null || isWhole(body.points, COURT_SCORE_MAX)) &&
    isCourtHeat(body)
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
    { fetchFn: sayingCourtHeat(options.fetchFn ?? fetch) },
  );
}

/**
 * The fetch of this one call, with READS_COURT_HEAT added to what the app
 * reads: the tile draws the court and its heat map (part L2), and no other
 * call of the app receives them.
 */
export function sayingCourtHeat(fetchFn: typeof fetch): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => {
    const headers = { ...((init?.headers ?? {}) as Record<string, string>) };
    const said = headers[READS_HEADER];
    headers[READS_HEADER] =
      said === undefined || said === ""
        ? READS_COURT_HEAT
        : `${said},${READS_COURT_HEAT}`;
    return fetchFn(input, { ...init, headers });
  }) as typeof fetch;
}
