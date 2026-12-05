import {
  WATER_SPOT_KINDS,
  WATER_SPOT_SPORTS,
  type WaterSpotSport,
  type WaterSportSpot,
  type WaterSportSpotDetail,
  type WaterSportSpots,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";
import type { Box } from "./flyingSites";

/**
 * The spots of the four sports on the water (TASK-533 part E, ADR-0428
 * clarification E, docs/API.md «Water sport spots»): OpenStreetMap data,
 * the same for everyone, so a box needs no token; a spot's page sends the
 * token when there is one, for «Your outings here». Not the points of
 * «Paddle» (paddle/waterSpots.ts). The bodies are
 * packages/shared-types/fixtures/water-sport-spots.json and
 * water-sport-spot.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** A box goes with this many decimals: about ten metres, enough for a map. */
const BOX_DECIMALS = 4;

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const isTextOrNull = (value: unknown) => value === null || typeof value === "string";
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number =>
  isNumber(value) && Number.isInteger(value) && value >= 0;

export function isWaterSportSpot(body: unknown): body is WaterSportSpot {
  if (!isObject(body)) {
    return false;
  }
  const { id, kind, sports, lat, lon } = body;
  return (
    isCount(id) &&
    (WATER_SPOT_KINDS as readonly unknown[]).includes(kind) &&
    Array.isArray(sports) &&
    sports.length > 0 &&
    sports.every((s) => (WATER_SPOT_SPORTS as readonly unknown[]).includes(s)) &&
    isNumber(lat) &&
    isNumber(lon) &&
    isTextOrNull(body.name) &&
    isTextOrNull(body.place) &&
    typeof body.osm_url === "string" &&
    body.osm_url.startsWith("https://www.openstreetmap.org/")
  );
}

export function isWaterSportSpots(body: unknown): body is WaterSportSpots {
  return (
    isObject(body) &&
    Array.isArray(body.spots) &&
    body.spots.every(isWaterSportSpot) &&
    typeof body.more === "boolean" &&
    typeof body.attribution === "string"
  );
}

export function isWaterSportSpotDetail(body: unknown): body is WaterSportSpotDetail {
  return (
    isObject(body) &&
    isWaterSportSpot(body.spot) &&
    (body.outings_here === null || isCount(body.outings_here)) &&
    typeof body.attribution === "string"
  );
}

/** GET /water-sport-spots: the spots of a box, at most 5° a side (else
 * 422), of one sport when given. */
export function waterSportSpotsIn(
  baseUrl: string,
  box: Box,
  options: Options & { sport?: WaterSpotSport | null; limit?: number } = {},
): Promise<AccountOutcome<WaterSportSpots>> {
  const { sport, limit, ...rest } = options;
  const at = (value: number) => value.toFixed(BOX_DECIMALS);
  const params = [
    `south=${at(box.south)}`,
    `west=${at(box.west)}`,
    `north=${at(box.north)}`,
    `east=${at(box.east)}`,
    ...(sport === undefined || sport === null ? [] : [`sport=${sport}`]),
    ...(limit === undefined ? [] : [`limit=${limit}`]),
  ].join("&");
  return ask(
    baseUrl,
    `/water-sport-spots?${params}`,
    { method: "GET" },
    isWaterSportSpots,
    rest,
  );
}

/** GET /water-sport-spots/{id}: one spot; with a token, how many of one's
 * own outings started there. */
export function fetchWaterSportSpot(
  baseUrl: string,
  spotId: number,
  options: Options & { token?: string | null } = {},
): Promise<AccountOutcome<WaterSportSpotDetail>> {
  const { token, ...rest } = options;
  return ask(
    baseUrl,
    `/water-sport-spots/${spotId}`,
    token ? { method: "GET", token } : { method: "GET" },
    isWaterSportSpotDetail,
    rest,
  );
}
