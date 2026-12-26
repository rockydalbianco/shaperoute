import type {
  SkiDayNotes,
  SkiEveningsBoard,
  SkiEveningsRow,
} from "@shaperoute/shared-types";
import { SKI_RATING_MAX } from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";
import { notNow } from "./notNow";
import { type SkiDaySent, UNKNOWN_DAY } from "./skiDays";

/**
 * A day of skiing's rating and après-ski, shared by the skier's choice, and
 * the evenings' leaderboard (TASK-549 part G, ADR-0433, docs/API.md «Voto e
 * après-ski condivisi»): PUT and DELETE /me/activities/{key}/ski-notes, GET
 * /me/ski-evenings-board, with the account's token. The bodies are
 * packages/shared-types/fixtures/ski-day-notes.json and
 * ski-evenings-board.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

export function isSkiDayNotes(body: unknown): body is SkiDayNotes {
  if (!isObject(body)) {
    return false;
  }
  const { rating, apres } = body;
  return (
    (rating === null ||
      (typeof rating === "number" &&
        Number.isInteger(rating) &&
        rating >= 1 &&
        rating <= SKI_RATING_MAX)) &&
    (apres === null || typeof apres === "boolean")
  );
}

function isRow(value: unknown): value is SkiEveningsRow {
  if (!isObject(value) || !isObject(value.user)) {
    return false;
  }
  const average = value.average_rating;
  return (
    isCount(value.rank) &&
    value.rank >= 1 &&
    typeof value.user.public_id === "string" &&
    typeof value.user.username === "string" &&
    typeof value.me === "boolean" &&
    isCount(value.evenings) &&
    (average === null ||
      (typeof average === "number" && average >= 1 && average <= SKI_RATING_MAX)) &&
    isCount(value.rated_days)
  );
}

export function isSkiEveningsBoard(body: unknown): body is SkiEveningsBoard {
  return (
    isObject(body) &&
    typeof body.from === "string" &&
    typeof body.to === "string" &&
    Array.isArray(body.rows) &&
    body.rows.every(isRow)
  );
}

const isEmpty = (body: unknown, status: number): body is null =>
  status === 204 && body === null;

/** What the phone does with an answer, as for the day's snow and gear
 * (skiDays.ts, sentOf): done, again later, or never. A day the API does not
 * have yet, a connection that fails, a session to sign in again: later. A
 * day that is not skiing, a body refused: never. */
export function notesSentOf(outcome: AccountOutcome<unknown>): SkiDaySent {
  if (outcome.kind === "ok") {
    return "sent";
  }
  if (
    outcome.kind === "api_error" &&
    (outcome.code === "invalid_request" ||
      (outcome.code === "http_error" && outcome.message !== UNKNOWN_DAY)) &&
    notNow(outcome) === null
  ) {
    return "refused";
  }
  return "later";
}

/** PUT /me/activities/{key}/ski-notes: written whole, the last one wins;
 * not both null. */
export function shareSkiNotes(
  baseUrl: string,
  token: string,
  key: string,
  notes: SkiDayNotes,
  options: Options = {},
): Promise<AccountOutcome<SkiDayNotes>> {
  return ask(
    baseUrl,
    `/me/activities/${encodeURIComponent(key)}/ski-notes`,
    { method: "PUT", body: { rating: notes.rating, apres: notes.apres }, token },
    isSkiDayNotes,
    options,
  );
}

/** DELETE /me/activities/{key}/ski-notes: 204, the server forgets them;
 * twice is no error. */
export function unshareSkiNotes(
  baseUrl: string,
  token: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    `/me/activities/${encodeURIComponent(key)}/ski-notes`,
    { method: "DELETE", token },
    isEmpty,
    options,
  );
}

/** GET /me/ski-evenings-board?from&to: the days as YYYY-MM-DD. */
export function fetchSkiEveningsBoard(
  baseUrl: string,
  token: string,
  from: string,
  to: string,
  options: Options = {},
): Promise<AccountOutcome<SkiEveningsBoard>> {
  const query = new URLSearchParams({ from, to }).toString();
  return ask(
    baseUrl,
    `/me/ski-evenings-board?${query}`,
    { method: "GET", token },
    isSkiEveningsBoard,
    options,
  );
}
