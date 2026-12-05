import type { LatLon } from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";
import { WIND_DECIMALS } from "./winds";

/**
 * The wind 10 m above the ground and its gusts, for the water sports
 * (TASK-533 part D2, ADR-0428 precisazione D, docs/API.md «Winds»): GET
 * /winds/surface for a place rounded to about a kilometre, as GET /winds.
 * Hour by hour from now: the speed, where it comes from and the strongest
 * gust of the hour before (null at the start of the model's run), with the
 * model, its run and the credit the app always shows. 503 when the server
 * has no fresh run for the place.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

export type SurfaceHour = {
  time: string;
  speed_ms: number;
  from_deg: number;
  gust_ms: number | null;
};
export type SurfaceWinds = {
  source: string;
  run: string;
  attribution: string;
  lat: number;
  lon: number;
  hours: SurfaceHour[];
};

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isSurfaceHour(value: unknown): value is SurfaceHour {
  return (
    isObject(value) &&
    typeof value.time === "string" &&
    !Number.isNaN(Date.parse(value.time)) &&
    isNumber(value.speed_ms) &&
    isNumber(value.from_deg) &&
    (value.gust_ms === null || isNumber(value.gust_ms))
  );
}

export function isSurfaceWinds(body: unknown): body is SurfaceWinds {
  return (
    isObject(body) &&
    typeof body.source === "string" &&
    typeof body.run === "string" &&
    typeof body.attribution === "string" &&
    isNumber(body.lat) &&
    isNumber(body.lon) &&
    Array.isArray(body.hours) &&
    body.hours.every(isSurfaceHour)
  );
}

/** GET /winds/surface around `place`, without a token. */
export function fetchSurfaceWinds(
  baseUrl: string,
  place: LatLon,
  options: Options = {},
): Promise<AccountOutcome<SurfaceWinds>> {
  const [lat, lon] = place.map((n) => n.toFixed(WIND_DECIMALS));
  return ask(
    baseUrl,
    `/winds/surface?lat=${lat}&lon=${lon}`,
    { method: "GET" },
    isSurfaceWinds,
    options,
  );
}
