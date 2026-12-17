import type { Activity, LatLon, RunActivity } from "@shaperoute/shared-types";

import { activityOffered } from "../settings/sport";

/**
 * What a file of another app says of an activity (TASK-312, ADR-0272;
 * docs/IMPORTAZIONI.md §3), as the readers of GPX, TCX and FIT give it:
 * every point it has, in its order, each with its position and its time
 * when it has them, and the sport when it says one. `importFile` decides
 * what of it becomes a run.
 */
export type FilePoint = {
  /** null: the point has no position (a treadmill, an indoor ride). */
  point: LatLon | null;
  /** Milliseconds since 1970 (UTC); null: the point has no time. */
  timeMs: number | null;
  /** Metres above the sea, from an IGC file (TASK-479 part F1); absent or
   * null for the other files, whose heights are not read. */
  altitudeM?: number | null;
};

export type FileTrack = {
  points: FilePoint[];
  /** What the file says the activity was, among MuW's sports; null when it
   * says nothing, or a sport MuW does not have (a walk, a swim). */
  sport: RunActivity | null;
  /** Read from an IGC file: a flight (TASK-479 part F1). */
  igc?: true;
};

/** A position on the Earth, or null: out of range, or 0, 0, which a device
 * without a fix writes. */
export function positionOf(lat: number, lon: number): LatLon | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) {
    return null;
  }
  return [lat, lon];
}

/** "2024-05-01T07:12:33Z", with or without fractions of a second, with an
 * offset or none (UTC, as GPX and TCX mean it). */
const ISO_TIME =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

/** The moment an ISO 8601 time names, in milliseconds since 1970; null for
 * anything else. */
export function isoTimeMs(text: string): number | null {
  const found = ISO_TIME.exec(text.trim());
  if (found === null) {
    return null;
  }
  const [, year, month, day, hour, minute, second, fraction, zone] = found;
  const ms = fraction === undefined ? 0 : Math.round(Number(`0.${fraction}`) * 1000);
  const utc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
    ms,
  );
  if (Number.isNaN(utc)) {
    return null;
  }
  return utc - offsetMs(zone);
}

/** "+02:00" as milliseconds ahead of UTC; Z and no zone are UTC. */
function offsetMs(zone: string | undefined): number {
  if (zone === undefined || zone.toUpperCase() === "Z") {
    return 0;
  }
  const sign = zone.startsWith("-") ? -1 : 1;
  const digits = zone.slice(1).replace(":", "");
  const hours = Number(digits.slice(0, 2));
  const minutes = digits.length > 2 ? Number(digits.slice(2, 4)) : 0;
  return sign * (hours * 60 + minutes) * 60_000;
}

/**
 * The sport a file names, as one of MuW's: GPX's <type> («running»,
 * «cycling», «walking», «hiking», Garmin's «gravel_cycling» and
 * «mountain_biking», MuW's «inline_skating», «wheelchair» and
 * «snowshoeing», Strava's «Wheelchair», «Snowshoe», «9», «1», «10», «4» and
 * «6», an e-bike's «e_biking» and «EBikeRide»), TCX's Sport («Running»,
 * «Biking»).
 * null for the others: the form starts from the sport of «Settings».
 */
export function sportOfWord(word: string): Activity | null {
  const name = word.trim().toLowerCase();
  // Strava's own numbers in its GPX: 9 a run, 1 a ride, 10 a walk, 4 a hike.
  if (name === "9") {
    return "running";
  }
  if (name === "1") {
    return "cycling";
  }
  if (name === "10") {
    return "walking";
  }
  if (name === "4") {
    return "hiking";
  }
  // A skate on inline skates (TASK-380): Strava's «6» and «InlineSkate»,
  // Garmin's «inline_skating»; never Strava's «IceSkate» or «RollerSki».
  const joined = name.replace(/[\s_-]/g, "");
  if (name === "6" || joined.includes("inlineskat") || joined.includes("rollerblad")) {
    return "inline_skating";
  }
  // In a wheelchair or pushing a stroller (TASK-414): MuW's and Strava's
  // «wheelchair», before Garmin's «wheelchair_push_run» is taken for a run.
  if (joined.includes("wheelchair")) {
    return "wheelchair";
  }
  // On snowshoes (TASK-413 B): MuW's and Garmin's «snowshoeing», Strava's
  // «Snowshoe», before a «snow shoe hike» is taken for a hike.
  if (joined.includes("snowshoe")) {
    return "snowshoeing";
  }
  if (name.includes("run")) {
    return "running";
  }
  // An e-bike ride (TASK-605): MuW's «e_biking», Strava's «EBikeRide»;
  // Garmin's «e_bike_mountain» is no e-bike ride of MuW's: a ride, as before.
  if (joined.includes("ebik") && !joined.includes("mountain")) {
    return eBikeRide();
  }
  // A gravel or an MTB ride (TASK-378), before the rides they also are.
  if (name.includes("gravel")) {
    return "gravel_biking";
  }
  // Garmin's «mountain_biking», Strava's «MountainBikeRide»; never
  // «mountaineering».
  if (name.replace(/[\s_-]/g, "").includes("mountainbik") || name.includes("mtb")) {
    return "mountain_biking";
  }
  if (name.includes("cycl") || name.includes("bik") || name.includes("ride")) {
    return "cycling";
  }
  if (
    name.includes("paddl") ||
    name.includes("kayak") ||
    name.includes("canoe") ||
    name === "sup"
  ) {
    return "paddling";
  }
  // Open water (TASK-323 D): a pool's file has no track to draw.
  if (name.includes("swim")) {
    return "swimming";
  }
  // A walk (TASK-371); a hike (TASK-377), Garmin's «hiking».
  if (name.includes("walk")) {
    return "walking";
  }
  if (name.includes("hik")) {
    return "hiking";
  }
  return null;
}

/** An e-bike ride as MuW keeps it (TASK-605 part A2): "e_biking" once
 * «E-bike» is ready, a ride before, which the server keeps before it has
 * part A1. */
export function eBikeRide(): Activity {
  return activityOffered("e_biking") ? "e_biking" : "cycling";
}
