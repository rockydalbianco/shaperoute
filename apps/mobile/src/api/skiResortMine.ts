import type {
  ResortNames,
  SkiBoardRow,
  SkiResortBoard,
  SkiResortLine,
  SkiResortLines,
  SkiResortMine,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * One's own story at a ski resort (TASK-549 part B on the server, parts F2
 * and F3 here, ADR-0433, docs/API.md «La scheda della stazione»): GET
 * /ski-resorts/{id}/mine, /lines and /board, with the account's token, as
 * they say things of one's own days. The bodies are
 * packages/shared-types/fixtures/ski-resort-mine.json, -lines.json and
 * -board.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;
const isTextOrNull = (value: unknown) => value === null || typeof value === "string";

function isNames(value: unknown): value is ResortNames {
  return (
    isObject(value) &&
    isCount(value.done) &&
    isCount(value.total) &&
    value.done <= value.total &&
    Array.isArray(value.missing) &&
    value.missing.every((name) => typeof name === "string")
  );
}

export function isSkiResortMine(body: unknown): body is SkiResortMine {
  return (
    isObject(body) &&
    typeof body.resort_id === "string" &&
    isTextOrNull(body.from) &&
    isTextOrNull(body.to) &&
    isCount(body.days) &&
    isCount(body.days_with_parts) &&
    isCount(body.vertical_m) &&
    isCount(body.descents) &&
    isCount(body.lifts) &&
    typeof body.covered === "boolean" &&
    isNames(body.pistes) &&
    isNames(body.lift_names)
  );
}

function isPoint(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((part) => typeof part === "number" && Number.isFinite(part))
  );
}

function isLine(value: unknown): value is SkiResortLine {
  return (
    isObject(value) &&
    typeof value.id === "number" &&
    (value.kind === "lift" || value.kind === "piste") &&
    typeof value.type === "string" &&
    isTextOrNull(value.name) &&
    typeof value.area === "boolean" &&
    Array.isArray(value.points) &&
    value.points.length >= 2 &&
    value.points.every(isPoint) &&
    typeof value.done === "boolean"
  );
}

/** The body, with the lines the phone can read: one it cannot is left out,
 * not the whole map. */
export function skiResortLinesOf(body: unknown): SkiResortLines | null {
  if (
    !isObject(body) ||
    typeof body.resort_id !== "string" ||
    typeof body.covered !== "boolean" ||
    !Array.isArray(body.lines)
  ) {
    return null;
  }
  return {
    resort_id: body.resort_id,
    covered: body.covered,
    lines: body.lines.filter(isLine),
  };
}

function isBoardRow(value: unknown): value is SkiBoardRow {
  return (
    isObject(value) &&
    isCount(value.rank) &&
    value.rank >= 1 &&
    isObject(value.user) &&
    typeof value.user.public_id === "string" &&
    typeof value.user.username === "string" &&
    typeof value.me === "boolean" &&
    isCount(value.days) &&
    isCount(value.vertical_m)
  );
}

export function isSkiResortBoard(body: unknown): body is SkiResortBoard {
  return (
    isObject(body) &&
    typeof body.resort_id === "string" &&
    typeof body.from === "string" &&
    typeof body.to === "string" &&
    Array.isArray(body.rows) &&
    body.rows.every(isBoardRow)
  );
}

const resortPath = (resortId: string, what: string) =>
  `/ski-resorts/${encodeURIComponent(resortId)}/${what}`;

/** GET /ski-resorts/{id}/mine: every one of one's days there. */
export function fetchSkiResortMine(
  baseUrl: string,
  token: string,
  resortId: string,
  options: Options = {},
): Promise<AccountOutcome<SkiResortMine>> {
  return ask(
    baseUrl,
    resortPath(resortId, "mine"),
    { method: "GET", token },
    isSkiResortMine,
    options,
  );
}

/** GET /ski-resorts/{id}/lines: the pistes and lifts for its map. */
export async function fetchSkiResortLines(
  baseUrl: string,
  token: string,
  resortId: string,
  options: Options = {},
): Promise<AccountOutcome<SkiResortLines>> {
  const outcome = await ask(
    baseUrl,
    resortPath(resortId, "lines"),
    { method: "GET", token },
    (body): body is SkiResortLines => skiResortLinesOf(body) !== null,
    options,
  );
  if (outcome.kind !== "ok") {
    return outcome;
  }
  const read = skiResortLinesOf(outcome.value);
  return read === null ? outcome : { ...outcome, value: read };
}

/** GET /ski-resorts/{id}/board: the season's leaderboard between two days. */
export function fetchSkiResortBoard(
  baseUrl: string,
  token: string,
  resortId: string,
  from: string,
  to: string,
  options: Options = {},
): Promise<AccountOutcome<SkiResortBoard>> {
  return ask(
    baseUrl,
    `${resortPath(resortId, "board")}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    { method: "GET", token },
    isSkiResortBoard,
    options,
  );
}
