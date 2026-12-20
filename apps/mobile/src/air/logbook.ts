import type { FlyingSite, Gear, LatLon } from "@shaperoute/shared-types";

import type { Activity } from "../api/activities";
import { gearTitle } from "../gear/gearKinds";
import { SAME_TAKEOFF_M } from "./sameTakeoff";
import { distanceM } from "./taskRoute";

/**
 * The flight logbook (TASK-617, ADR-0388 precisazione TASK-617, the user's
 * answers of 2026-12-17): the paragliding flights of the account, from the
 * numbers the API already gives, added up for this year and for all time,
 * year by year, by wing and by takeoff. Only hours: no deadlines, reminders
 * or checks (those are TASK-494's).
 *
 * The hours are the recorded time (`duration_s`, pauses left out), as
 * «Your flights» and the post show it (the user's answer 2); in a hike &
 * fly the walk counts too.
 */

/** One flight of the logbook: what the list of activities says of it. */
export type LogbookFlight = {
  /** The activity's key. */
  key: string;
  startMs: number;
  durationS: number;
  distanceM: number;
  /** The first point of its line: where it began. Null without one. */
  start: LatLon | null;
  /** The town it began in, when the API found it. */
  place: string | null;
};

/** Flights, seconds and metres added up. */
export type Sums = {
  flights: number;
  durationS: number;
  distanceM: number;
};

export const NO_SUMS: Sums = { flights: 0, durationS: 0, distanceM: 0 };

/** The takeoffs shown before «Show all takeoffs» (the user's answer 4). */
export const TOP_TAKEOFFS = 10;

/** A takeoff's name is the one of the OpenStreetMap takeoff nearest to it
 * within this (the user's answer 4); else the town. */
export const SITE_NAME_M = 1000;

function finite(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * The paragliding flights among `activities`, imported ones too, the oldest
 * first. One with a time that is not a time is left out.
 */
export function flightsOf(activities: readonly Activity[]): LogbookFlight[] {
  const flights: LogbookFlight[] = [];
  for (const run of activities) {
    if (run.activity !== "paragliding") {
      continue;
    }
    const startMs = Date.parse(run.started_at);
    if (!Number.isFinite(startMs)) {
      continue;
    }
    flights.push({
      key: run.id,
      startMs,
      durationS: finite(run.duration_s),
      distanceM: finite(run.distance_m),
      start: run.track_preview[0] ?? null,
      place: run.place,
    });
  }
  return flights.sort((a, b) => a.startMs - b.startMs || a.key.localeCompare(b.key));
}

export function sumsOf(flights: readonly LogbookFlight[]): Sums {
  return flights.reduce<Sums>(
    (sums, flight) => ({
      flights: sums.flights + 1,
      durationS: sums.durationS + flight.durationS,
      distanceM: sums.distanceM + flight.distanceM,
    }),
    NO_SUMS,
  );
}

/** The year of a moment on the phone's clock. */
export type YearOf = (ms: number) => number;

export const phoneYear: YearOf = (ms) => new Date(ms).getFullYear();

export type YearSums = { year: number; sums: Sums };

/** Year by year, the latest first; a year without flights is not there. */
export function byYear(
  flights: readonly LogbookFlight[],
  yearOf: YearOf = phoneYear,
): YearSums[] {
  const years = new Map<number, LogbookFlight[]>();
  for (const flight of flights) {
    const year = yearOf(flight.startMs);
    years.set(year, [...(years.get(year) ?? []), flight]);
  }
  return [...years.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, some]) => ({ year, sums: sumsOf(some) }));
}

/** This year's sums: none when nothing was flown in it. */
export function yearSums(years: readonly YearSums[], year: number): Sums {
  return years.find((one) => one.year === year)?.sums ?? NO_SUMS;
}

/** The flights that began near one another: one takeoff. */
export type TakeoffGroup = {
  /** Where its first flight began: the others are within SAME_TAKEOFF_M. */
  at: LatLon;
  /** The town of its first flight with one. */
  place: string | null;
  sums: Sums;
  /** Its flights' keys, the oldest first: the CSV names each one's takeoff. */
  keys: readonly string[];
};

/**
 * The takeoffs (the user's answer 4): each flight, the oldest first, joins
 * the first group whose first flight began within SAME_TAKEOFF_M of it,
 * else starts one. The most hours first, then the most flights, then the
 * first flown. A flight without a line has no takeoff.
 */
export function takeoffsOf(flights: readonly LogbookFlight[]): TakeoffGroup[] {
  const groups: { at: LatLon; place: string | null; flights: LogbookFlight[] }[] = [];
  for (const flight of flights) {
    if (flight.start === null) {
      continue;
    }
    const start = flight.start;
    const group = groups.find(
      (one) => distanceM(one.at, start, "wgs84") <= SAME_TAKEOFF_M,
    );
    if (group === undefined) {
      groups.push({ at: start, place: flight.place, flights: [flight] });
    } else {
      group.flights.push(flight);
      group.place = group.place ?? flight.place;
    }
  }
  return groups
    .map((group, order) => ({ group, order, sums: sumsOf(group.flights) }))
    .sort(
      (a, b) =>
        b.sums.durationS - a.sums.durationS ||
        b.sums.flights - a.sums.flights ||
        a.order - b.order,
    )
    .map(({ group, sums }) => ({
      at: group.at,
      place: group.place,
      sums,
      keys: group.flights.map((flight) => flight.key),
    }));
}

/**
 * The name of a takeoff: the OpenStreetMap takeoff nearest to it within
 * SITE_NAME_M that has a name, else its town; null with neither.
 */
export function takeoffName(
  group: Pick<TakeoffGroup, "at" | "place">,
  sites: readonly Pick<FlyingSite, "kind" | "lat" | "lon" | "name">[],
): string | null {
  let best: { name: string; m: number } | null = null;
  for (const site of sites) {
    if (site.kind !== "takeoff" || site.name === null || site.name.trim() === "") {
      continue;
    }
    const m = distanceM(group.at, [site.lat, site.lon], "wgs84");
    if (m <= SITE_NAME_M && (best === null || m < best.m)) {
      best = { name: site.name.trim(), m };
    }
  }
  return best?.name ?? group.place;
}

/** A wing of the gear with its hours. */
export type WingRow = {
  id: string;
  name: string;
  retired: boolean;
  sums: Sums;
};

/**
 * The wings (the user's answer 3): every paraglider of the gear, retired
 * ones too, with the totals the server counts from the flights linked to
 * it, for all time; the most hours first, the ones in use before the
 * retired. «No wing»: the flights of all time not linked to a wing, null
 * when there are none. A flight linked to two wings counts in both, so the
 * rest can only be guessed by subtraction, never below zero.
 */
export function wingsOf(
  gear: readonly Gear[],
  total: Sums,
): { wings: WingRow[]; noWing: Sums | null } {
  const wings = gear
    .filter((item) => item.kind === "paraglider")
    .map((item) => ({
      id: item.id,
      name: gearTitle(item),
      retired: item.retired,
      sums: {
        flights: finite(item.totals.activities),
        durationS: finite(item.totals.duration_s),
        distanceM: finite(item.totals.distance_m),
      },
    }))
    .sort(
      (a, b) =>
        Number(a.retired) - Number(b.retired) ||
        b.sums.durationS - a.sums.durationS ||
        a.name.localeCompare(b.name),
    );
  const linked = wings.reduce(
    (sums, wing) => ({
      flights: sums.flights + wing.sums.flights,
      durationS: sums.durationS + wing.sums.durationS,
      distanceM: sums.distanceM + wing.sums.distanceM,
    }),
    NO_SUMS,
  );
  const flights = total.flights - linked.flights;
  const noWing =
    flights > 0
      ? {
          flights,
          durationS: Math.max(0, total.durationS - linked.durationS),
          distanceM: Math.max(0, total.distanceM - linked.distanceM),
        }
      : null;
  return { wings, noWing };
}
