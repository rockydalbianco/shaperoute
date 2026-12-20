import type { LatLon } from "@shaperoute/shared-types";

import { type KeptList, keptList } from "../storage/keptList";
import {
  type FlightFix,
  type KeptFlightEntry,
  keptFlight,
  keptFlights,
} from "./flightArchive";
import { analysisOf } from "./flightAnalysis";
import { distanceM } from "./taskRoute";

/**
 * «My thermals» (TASK-625, ADR-0388 precisazione TASK-625): the thermals of
 * the pilot's own past flights, the ones kept whole on the phone
 * (`flightArchive`), as dots for the flight map. Each flight's thermals are
 * worked out once and kept in a small file; the dots near the pilot are the
 * thermals within NEAR_M, those within MERGE_M of one another made one.
 * Past places with their date, never advice: nothing here says «go there».
 * Nothing leaves the phone.
 */

/** The file of each kept flight's thermals, in the documents. */
export const MY_THERMALS_FILE = "my-thermals.json";
/** A thermal climbing less than this on average is left out, m/s. */
export const MIN_CLIMB_MPS = 0.5;
/** Thermals closer than this to a dot's centre are that dot, metres. */
export const MERGE_M = 150;
/** Only the thermals this near the pilot are dots, metres. */
export const NEAR_M = 30_000;
/** The most dots, the nearest ones. */
export const MAX_DOTS = 300;
/** Flights worked out in one step, so the map is never held up long. */
export const FLIGHTS_PER_STEP = 1;

/** One thermal of a kept flight, as it is kept in the file. */
export type KeptThermal = {
  /** Where it was: its middle fix. */
  centre: LatLon;
  /** Its average climb, m/s. */
  climbMps: number;
  /** How long it lasted, seconds. */
  seconds: number;
  /** The height it was left at, metres above the sea. */
  exitAltM: number;
  /** When it began. */
  atMs: number;
};

/** A kept flight's thermals; none when the flight could not be read, so it
 * is not read again. */
export type FlightThermals = { key: string; thermals: KeptThermal[] };

/** A dot on the map: one thermal, or a few close to one another. */
export type ThermalDot = {
  centre: LatLon;
  /** The average climb of its thermals, weighted by their time, m/s. */
  climbMps: number;
  /** The average height its thermals were left at, metres. */
  exitAltM: number;
  /** How many thermals it is. */
  times: number;
  /** When the latest of them began. */
  lastMs: number;
};

const round = (value: number, places: number) => {
  const scale = 10 ** places;
  return Math.round(value * scale) / scale;
};

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

function isKeptThermal(value: unknown): value is KeptThermal {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const one = value as Record<string, unknown>;
  return (
    Array.isArray(one.centre) &&
    one.centre.length === 2 &&
    one.centre.every(isNumber) &&
    isNumber(one.climbMps) &&
    isNumber(one.seconds) &&
    isNumber(one.exitAltM) &&
    isNumber(one.atMs)
  );
}

export function isFlightThermals(value: unknown): value is FlightThermals {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const one = value as Record<string, unknown>;
  return (
    typeof one.key === "string" &&
    Array.isArray(one.thermals) &&
    one.thermals.every(isKeptThermal)
  );
}

const phoneList: KeptList<FlightThermals> = keptList(
  MY_THERMALS_FILE,
  isFlightThermals,
);

/** The thermals of one flight worth a dot: those climbing MIN_CLIMB_MPS or
 * more, in the order they were flown. */
export function thermalsOfFlight(fixes: readonly FlightFix[]): KeptThermal[] {
  const analysis = analysisOf(fixes);
  if (analysis === null) {
    return [];
  }
  return analysis.thermals
    .filter((t) => t.avgClimbMps >= MIN_CLIMB_MPS)
    .map((t) => ({
      centre: [round(t.centre[0], 6), round(t.centre[1], 6)] as LatLon,
      climbMps: round(t.avgClimbMps, 2),
      seconds: Math.round((t.endMs - t.startMs) / 1000),
      exitAltM: round(t.exitAltM, 1),
      atMs: t.startMs,
    }));
}

/** Where the flights and the file of their thermals are: the phone's, or a
 * test's. */
export type MyThermalsShelf = {
  /** The flights kept whole, the one that began first first. */
  flights(): KeptFlightEntry[];
  /** A kept flight's fixes; null when it cannot be read. */
  read(key: string): FlightFix[] | null;
  list: KeptList<FlightThermals>;
};

export const phoneThermalsShelf: MyThermalsShelf = {
  flights: () => keptFlights(),
  read: (key) => keptFlight(key),
  list: phoneList,
};

export type MyThermalsStep = {
  /** Each kept flight's thermals worked out so far. */
  flights: FlightThermals[];
  /** Kept flights still to be worked out. */
  pending: number;
};

/**
 * One step: the flights no longer kept leave the file, and at most
 * `perStep` of the kept flights not yet in it are worked out and added.
 * The file is written only when it changes. Called again while `pending`
 * is more than 0; a flight already in the file is never read again.
 */
export function myThermalsStep(
  shelf: MyThermalsShelf = phoneThermalsShelf,
  perStep: number = FLIGHTS_PER_STEP,
): MyThermalsStep {
  const entries = shelf.flights();
  const keys = new Set(entries.map((one) => one.key));
  const stored = shelf.list.load();
  const kept = stored.filter((one) => keys.has(one.key));
  const done = new Set(kept.map((one) => one.key));
  // The latest flights first: they are the likeliest to be near.
  const missing = entries
    .filter((one) => !done.has(one.key))
    .sort((a, b) => b.startMs - a.startMs);
  const now = missing.slice(0, Math.max(0, perStep));
  const added = now.map((one) => {
    const fixes = shelf.read(one.key);
    return { key: one.key, thermals: fixes === null ? [] : thermalsOfFlight(fixes) };
  });
  const flights = [...kept, ...added];
  if (added.length > 0 || kept.length !== stored.length) {
    // Refused (phone full): the thermals are still shown, and worked out
    // again next time.
    shelf.list.save(flights);
  }
  return { flights, pending: missing.length - now.length };
}

type Group = {
  latSum: number;
  lonSum: number;
  centre: LatLon;
  climbTime: number;
  climbSum: number;
  seconds: number;
  altSum: number;
  times: number;
  lastMs: number;
};

const dist = (a: LatLon, b: LatLon) => distanceM(a, b, "faiSphere");

/**
 * The dots near `at`: the kept thermals within NEAR_M (and MERGE_M more, so
 * a dot on the edge has all its thermals), taken from the oldest, each one
 * joining the dot whose centre is nearest within MERGE_M, or starting a new
 * one. Then the dots within NEAR_M, the nearest first, at most `max`. The
 * same thermals give the same dots.
 */
export function dotsNear(
  flights: readonly FlightThermals[],
  at: LatLon,
  max: number = MAX_DOTS,
): ThermalDot[] {
  const near = flights
    .flatMap((one) => one.thermals)
    .filter((t) => dist(t.centre, at) <= NEAR_M + MERGE_M)
    .sort(
      (a, b) =>
        a.atMs - b.atMs || a.centre[0] - b.centre[0] || a.centre[1] - b.centre[1],
    );
  const groups: Group[] = [];
  for (const t of near) {
    let best: Group | null = null;
    let bestM = MERGE_M;
    for (const group of groups) {
      const m = dist(group.centre, t.centre);
      if (m <= bestM) {
        best = group;
        bestM = m;
      }
    }
    if (best === null) {
      best = {
        latSum: 0,
        lonSum: 0,
        centre: t.centre,
        climbTime: 0,
        climbSum: 0,
        seconds: 0,
        altSum: 0,
        times: 0,
        lastMs: t.atMs,
      };
      groups.push(best);
    }
    best.latSum += t.centre[0];
    best.lonSum += t.centre[1];
    best.times += 1;
    best.centre = [best.latSum / best.times, best.lonSum / best.times];
    best.climbTime += t.climbMps * t.seconds;
    best.climbSum += t.climbMps;
    best.seconds += t.seconds;
    best.altSum += t.exitAltM;
    best.lastMs = Math.max(best.lastMs, t.atMs);
  }
  return groups
    .map((group) => ({ group, m: dist(group.centre, at) }))
    .filter(({ m }) => m <= NEAR_M)
    .sort((a, b) => a.m - b.m)
    .slice(0, Math.max(0, max))
    .map(({ group }) => ({
      centre: group.centre,
      climbMps:
        group.seconds > 0
          ? group.climbTime / group.seconds
          : group.climbSum / group.times,
      exitAltM: group.altSum / group.times,
      times: group.times,
      lastMs: group.lastMs,
    }));
}
