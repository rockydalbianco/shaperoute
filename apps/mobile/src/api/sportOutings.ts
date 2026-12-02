import {
  OUTING_ACTIVITIES,
  type OutingActivity,
  type SportOuting,
  type SportOutings,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * The outings of a sport without «Draw» (TASK-526 part A, ADR-0421,
 * docs/API.md): GET /me/sport-outings, the body is
 * packages/shared-types/fixtures/sport-outings.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const isNumberOrNull = (value: unknown) => value === null || isNumber(value);
const isTextOrNull = (value: unknown) => value === null || typeof value === "string";

export function isSportOuting(value: unknown): value is SportOuting {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    typeof value.started_at === "string" &&
    isNumber(value.distance_m) &&
    isNumber(value.duration_s) &&
    isNumberOrNull(value.climb_m) &&
    isNumberOrNull(value.top_m) &&
    isTextOrNull(value.title) &&
    isTextOrNull(value.place)
  );
}

export function isSportOutings(body: unknown): body is SportOutings {
  return (
    isObject(body) &&
    (OUTING_ACTIVITIES as readonly unknown[]).includes(body.activity) &&
    typeof body.from === "string" &&
    typeof body.to === "string" &&
    Array.isArray(body.outings) &&
    body.outings.every(isSportOuting)
  );
}

/** GET /me/sport-outings: the account's outings of `activity` that began
 * between two days, both counted; the latest first. */
export function fetchSportOutings(
  baseUrl: string,
  token: string,
  activity: OutingActivity,
  from: string,
  to: string,
  options: Options = {},
): Promise<AccountOutcome<SportOutings>> {
  const query = [
    `activity=${encodeURIComponent(activity)}`,
    `from=${encodeURIComponent(from)}`,
    `to=${encodeURIComponent(to)}`,
  ].join("&");
  return ask(
    baseUrl,
    `/me/sport-outings?${query}`,
    { method: "GET", token },
    isSportOutings,
    options,
  );
}
