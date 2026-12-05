import {
  type Pitch,
  type PitchCorner,
  type Pitches,
  PITCH_SPORTS,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * The football pitches of OpenStreetMap near a point (TASK-552 part B5a/B5b,
 * ADR-0436, docs/API.md «Il campo della partita»): GET /pitches, asked by
 * the server of Overpass, never by the phone. The answer is
 * packages/shared-types/fixtures/pitches.json.
 */

type Options = { fetchFn?: typeof fetch };

function isCorner(value: unknown): value is PitchCorner {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((part) => typeof part === "number" && Number.isFinite(part))
  );
}

export function isPitch(value: unknown): value is Pitch {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const pitch = value as Record<string, unknown>;
  return (
    typeof pitch.id === "string" &&
    (PITCH_SPORTS as readonly unknown[]).includes(pitch.sport) &&
    Array.isArray(pitch.corners) &&
    pitch.corners.length === 4 &&
    pitch.corners.every(isCorner) &&
    typeof pitch.length_m === "number" &&
    typeof pitch.width_m === "number" &&
    typeof pitch.distance_m === "number"
  );
}

export function isPitches(body: unknown): body is Pitches {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const { pitches } = body as Record<string, unknown>;
  return Array.isArray(pitches) && pitches.every(isPitch);
}

/** GET /pitches: the pitches within 400 m of `point`, the nearest first;
 * a 503 when OpenStreetMap does not answer. */
export function fetchPitches(
  baseUrl: string,
  token: string,
  [lat, lon]: readonly [number, number],
  options: Options = {},
): Promise<AccountOutcome<Pitches>> {
  return ask(
    baseUrl,
    `/pitches?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`,
    { method: "GET", token },
    isPitches,
    options,
  );
}
