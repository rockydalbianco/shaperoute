import {
  type Court,
  type CourtHeatSport,
  type Courts,
  COURT_SPORTS,
  type PitchCorner,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * The courts of basketball, tennis and padel of OpenStreetMap near a point
 * (TASK-552 part J2, ADR-0436): GET /courts, asked by the server of
 * Overpass, never by the phone. The point goes rounded to three decimals
 * (about 100 m): the server rounds it so all the same, and the phone picks
 * the court with its own fixes, which never leave it. The answer is
 * packages/shared-types/fixtures/courts.json.
 */

type Options = { fetchFn?: typeof fetch };

function isCorner(value: unknown): value is PitchCorner {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((part) => typeof part === "number" && Number.isFinite(part))
  );
}

export function isCourt(value: unknown): value is Court {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const court = value as Record<string, unknown>;
  return (
    typeof court.id === "string" &&
    (COURT_SPORTS as readonly unknown[]).includes(court.sport) &&
    Array.isArray(court.corners) &&
    court.corners.length === 4 &&
    court.corners.every(isCorner) &&
    typeof court.length_m === "number" &&
    typeof court.width_m === "number" &&
    typeof court.distance_m === "number"
  );
}

export function isCourts(body: unknown): body is Courts {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const { courts } = body as Record<string, unknown>;
  return Array.isArray(courts) && courts.every(isCourt);
}

/** A coordinate rounded to three decimals, as the query sends it. */
export function roughly(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

/** GET /courts: the courts of `sport` within 400 m of `point`, the nearest
 * first; a 503 when OpenStreetMap does not answer. */
export function fetchCourts(
  baseUrl: string,
  token: string,
  [lat, lon]: readonly [number, number],
  sport: CourtHeatSport,
  options: Options = {},
): Promise<AccountOutcome<Courts>> {
  return ask(
    baseUrl,
    `/courts?lat=${roughly(lat)}&lon=${roughly(lon)}&sport=${sport}`,
    { method: "GET", token },
    isCourts,
    options,
  );
}
