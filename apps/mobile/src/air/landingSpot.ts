import { t } from "../i18n";
import type { Track } from "../navigation/trackRecorder";
import { timeOfDay } from "../units/timeOfDay";

/**
 * «Send my landing spot» (TASK-615, ADR-0388 precisazione TASK-615): at the
 * end of a flight, where the pilot is, to whom the pilot chooses, for the
 * retrieve. The spot is the track's last point and its time: no new request
 * to the GPS, so it is there at once and without signal, and in a race on
 * foot and in the air it is where the pilot is now. It leaves the phone only
 * through the phone's share sheet; MuW's server never has it.
 */

export type LandingSpot = {
  lat: number;
  lon: number;
  /** When the track's last point was taken, in milliseconds. */
  timeMs: number;
};

/** Five decimals: about one metre, as much as a phone's GPS says. */
const DECIMALS = 5;
const SCALE = 10 ** DECIMALS;

/** The track's last point, or null for a track with none. */
export function landingSpotOf(track: Track): LandingSpot | null {
  const last = track.fixes[track.fixes.length - 1];
  if (last === undefined) {
    return null;
  }
  const [lat, lon] = last.point;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }
  return { lat, lon, timeMs: last.timeMs };
}

/**
 * A degree with five fixed decimals and a decimal point in every language,
 * so it pastes into any navigator: «46.01234», «-0.50000». Written by hand.
 */
export function coordinate(value: number): string {
  const whole = Math.round(Math.abs(value) * SCALE);
  const units = Math.floor(whole / SCALE);
  const fraction = String(whole % SCALE).padStart(DECIMALS, "0");
  const sign = value < 0 && whole > 0 ? "-" : "";
  return `${sign}${units}.${fraction}`;
}

/** «46.01234, 11.23456»: latitude first, as everywhere in MuW. */
export function coordinatesText(spot: LandingSpot): string {
  return `${coordinate(spot.lat)}, ${coordinate(spot.lon)}`;
}

/** The spot on Google Maps: the app on a phone that has it, else the web. */
export function landingSpotLink(spot: LandingSpot): string {
  const query = `${coordinate(spot.lat)},${coordinate(spot.lon)}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** The message, in the app's language, then the coordinates in clear. */
export function landingSpotMessage(spot: LandingSpot): string {
  const time = timeOfDay(spot.timeMs);
  const link = landingSpotLink(spot);
  return `${t("Landed at {time}, I'm here: {link}", { time, link })}\n${coordinatesText(spot)}`;
}
