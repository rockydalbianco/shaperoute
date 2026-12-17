import type { LatLon } from "@shaperoute/shared-types";
import {
  GOLF_COURSES_MAX,
  GOLF_HOLES_MAX,
  GOLF_OSM_ID_PATTERN,
  type GolfCourses,
} from "@shaperoute/shared-types/src/golf";

import { GOLF_ON } from "../golf/golfOn";
import { type AccountOutcome, ask } from "./accounts";
import { isFiniteNumber } from "./guards";

/**
 * The golf courses near the player (TASK-552 parts C2 and C3, ADR-0436,
 * docs/API.md «Golf courses»): at the start of a round, the courses of
 * OpenStreetMap within 1 km, with their holes, pars and greens. The point
 * goes rounded to 3 decimals (about 100 m), as the API rounds it, and is
 * asked once a round. When the API has no answer (503 from an Overpass
 * that is away, 429), the round starts all the same: the par is set by
 * hand and «To the green» is not shown. Never asked while `GOLF_ON` is off.
 * The body is packages/shared-types/fixtures/golf-courses.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

export const ROUND_DECIMALS = 3;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const isCount = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

function isPoint(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    isFiniteNumber(value[0]) &&
    isFiniteNumber(value[1])
  );
}

function isGreen(value: unknown): boolean {
  return (
    value === null ||
    (isObject(value) &&
      isPoint(value.front) &&
      isPoint(value.middle) &&
      isPoint(value.back))
  );
}

export function isGolfCourses(body: unknown): body is GolfCourses {
  return (
    isObject(body) &&
    Array.isArray(body.courses) &&
    body.courses.length <= GOLF_COURSES_MAX &&
    body.courses.every(
      (course: unknown) =>
        isObject(course) &&
        typeof course.id === "string" &&
        GOLF_OSM_ID_PATTERN.test(course.id) &&
        (course.name === null || typeof course.name === "string") &&
        isFiniteNumber(course.distance_m) &&
        Array.isArray(course.holes) &&
        course.holes.length <= GOLF_HOLES_MAX &&
        course.holes.every(
          (hole: unknown) =>
            isObject(hole) &&
            isCount(hole.number) &&
            isCount(hole.par) &&
            isGreen(hole.green),
        ),
    )
  );
}

/** `point` rounded as the API rounds it: what leaves the phone. */
export function roundedPoint([lat, lon]: LatLon): LatLon {
  const factor = 10 ** ROUND_DECIMALS;
  return [Math.round(lat * factor) / factor, Math.round(lon * factor) / factor];
}

/** GET /golf-courses?lat=&lon=: the courses near `point`, the nearest
 * first. "off" without asking while golf is off. */
export async function fetchGolfCourses(
  baseUrl: string,
  token: string,
  point: LatLon,
  options: Options = {},
  on: boolean = GOLF_ON,
): Promise<AccountOutcome<GolfCourses> | { kind: "off" }> {
  if (!on) {
    return { kind: "off" };
  }
  const [lat, lon] = roundedPoint(point);
  return ask(
    baseUrl,
    `/golf-courses?lat=${lat}&lon=${lon}`,
    { method: "GET", token },
    isGolfCourses,
    options,
  );
}

/** The courses found, or none: with no answer (off, no network, 503, 429)
 * the round starts without a course. */
export function coursesFound(
  outcome: AccountOutcome<GolfCourses> | { kind: "off" },
): GolfCourses["courses"] {
  return outcome.kind === "ok" ? outcome.value.courses : [];
}
