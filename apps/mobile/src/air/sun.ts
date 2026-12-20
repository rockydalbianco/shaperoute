import type { LatLon } from "@shaperoute/shared-types";

import { NO_VALUE } from "./flightUnits";

/**
 * The sunset and the end of civil dusk on the phone (TASK-622, ADR-0388
 * precisazione TASK-622): NOAA's public solar calculations (after Meeus,
 * «Astronomical Algorithms»), no library, no network. Within a minute of
 * NOAA's own calculator at the latitudes we fly.
 *
 * Numbers only: what the times say is for the pilot, never «land now».
 */

/** The upper limb on the horizon, with the air's refraction: the sunset of
 * the weather apps. */
export const SUNSET_ZENITH_DEG = 90.833;
/** The sun 6° under the horizon: the end of civil dusk. */
export const CIVIL_DUSK_ZENITH_DEG = 96;

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
/** Julian day of 1970-01-01T00:00Z. */
const UNIX_EPOCH_JD = 2440587.5;
const J2000_JD = 2451545;

const rad = (deg: number): number => (deg * Math.PI) / 180;
const deg = (r: number): number => (r * 180) / Math.PI;

type SolarDay = {
  /** Declination of the sun, radians. */
  declRad: number;
  /** Equation of time, minutes. */
  eqTimeMin: number;
};

/** The sun's declination and the equation of time at an instant. */
function solarAt(ms: number): SolarDay {
  const t = (ms / DAY_MS + UNIX_EPOCH_JD - J2000_JD) / 36525;
  const l0 = (((280.46646 + t * (36000.76983 + t * 0.0003032)) % 360) + 360) % 360;
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const mr = rad(m);
  const center =
    Math.sin(mr) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * mr) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * mr) * 0.000289;
  const omega = rad(125.04 - 1934.136 * t);
  const lambda = rad(l0 + center - 0.00569 - 0.00478 * Math.sin(omega));
  const eps0 =
    23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const eps = rad(eps0 + 0.00256 * Math.cos(omega));
  const declRad = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const y = Math.tan(eps / 2) ** 2;
  const l0r = rad(l0);
  const eqTimeMin =
    4 *
    deg(
      y * Math.sin(2 * l0r) -
        2 * e * Math.sin(mr) +
        4 * e * y * Math.sin(mr) * Math.cos(2 * l0r) -
        0.5 * y * y * Math.sin(4 * l0r) -
        1.25 * e * e * Math.sin(2 * mr),
    );
  return { declRad, eqTimeMin };
}

/**
 * The evening instant (ms) the sun's centre reaches `zenithDeg` on the
 * calendar day `year`-`month`-`day` at `point`, or null when it does not
 * that day (midnight sun, polar night, a dusk that never ends). `month`
 * counts from 1. The day is counted from its UTC midnight: west of
 * Greenwich the evening falls after the next UTC midnight, as it should.
 */
export function eveningAt(
  point: LatLon,
  year: number,
  month: number,
  day: number,
  zenithDeg: number,
): number | null {
  const [lat, lon] = point;
  const midnight = Date.UTC(year, month - 1, day);
  // First at the local noon, then once more at the instant found.
  let at = midnight + (720 - 4 * lon) * MINUTE_MS;
  for (let i = 0; i < 2; i += 1) {
    const { declRad, eqTimeMin } = solarAt(at);
    const latRad = rad(lat);
    const cosHa =
      Math.cos(rad(zenithDeg)) / (Math.cos(latRad) * Math.cos(declRad)) -
      Math.tan(latRad) * Math.tan(declRad);
    if (!(cosHa >= -1 && cosHa <= 1)) {
      return null;
    }
    const haDeg = deg(Math.acos(cosHa));
    at = midnight + (720 - 4 * (lon - haDeg) - eqTimeMin) * MINUTE_MS;
  }
  return at;
}

export type Evening = {
  /** The sunset, ms; null when the sun does not set that day. */
  sunsetMs: number | null;
  /** The end of civil dusk, ms; null when it does not end that day. */
  civilDuskMs: number | null;
};

/** Today's sunset and end of civil dusk at `point`, today being the
 * calendar day of the sun's own time there (UTC plus 4 minutes a degree
 * east): not the phone's zone, which may be another place's, nor a day
 * that turns at UTC midnight while it is afternoon in California. */
export function eveningOf(point: LatLon, nowMs: number): Evening {
  const today = new Date(nowMs + point[1] * 4 * MINUTE_MS);
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth() + 1;
  const d = today.getUTCDate();
  return {
    sunsetMs: eveningAt(point, y, m, d, SUNSET_ZENITH_DEG),
    civilDuskMs: eveningAt(point, y, m, d, CIVIL_DUSK_ZENITH_DEG),
  };
}

/** «0:35», «1:05»: hours and minutes left until `toMs`, rounded down;
 * «–» once it is past or when there is none. */
export function timeLeftText(nowMs: number, toMs: number | null): string {
  if (toMs === null || !Number.isFinite(toMs) || toMs <= nowMs) {
    return NO_VALUE;
  }
  const minutes = Math.floor((toMs - nowMs) / MINUTE_MS);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}
