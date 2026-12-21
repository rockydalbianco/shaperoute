import type { LatLon } from "@shaperoute/shared-types";
import { useSyncExternalStore } from "react";

import { apiUrl } from "../api/apiUrl";
import {
  fetchSurfaceWinds,
  isSurfaceWinds,
  type SurfaceHour,
  type SurfaceWinds,
} from "../api/surfaceWinds";
import { type KeptList, keptList } from "../storage/keptList";
import { knots } from "./waterUnits";

/**
 * The wind on the water kept on the phone (TASK-533 part D2, ADR-0428
 * precisazione D): the 10 m wind and its gusts, asked for a place (where
 * the phone is, or a spot) where there is network and kept for the beach,
 * where there often is none. A few places at once, the last asked first;
 * asked again for a place when it is old. Without an answer the kept one
 * stays, with its run's time always shown. Numbers only: never «good»,
 * «safe» or «go out».
 */

export const SURFACE_WINDS_FILE = "surface-winds.json";
/** Kept winds still serve this close, degrees (some 5 km). */
export const SAME_PLACE_DEG = 0.05;
/** And this long: a model runs every 3 to 12 hours. */
export const FRESH_MS = 3 * 3600 * 1000;
/** Places kept at once: here and a few spots. */
export const PLACES_KEPT = 5;

export type KeptSurfaceWinds = {
  place: LatLon;
  fetchedAtMs: number;
  winds: SurfaceWinds;
};

function isKept(value: unknown): value is KeptSurfaceWinds {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const one = value as Record<string, unknown>;
  return (
    Array.isArray(one.place) &&
    one.place.length === 2 &&
    one.place.every((n) => typeof n === "number") &&
    typeof one.fetchedAtMs === "number" &&
    isSurfaceWinds(one.winds)
  );
}

const kept: KeptList<KeptSurfaceWinds> = keptList(SURFACE_WINDS_FILE, isKept);

function samePlace(a: LatLon, b: LatLon): boolean {
  return (
    Math.abs(a[0] - b[0]) <= SAME_PLACE_DEG && Math.abs(a[1] - b[1]) <= SAME_PLACE_DEG
  );
}

let current: KeptSurfaceWinds[] | undefined;
const listeners = new Set<() => void>();

function keptNow(list: KeptList<KeptSurfaceWinds>): KeptSurfaceWinds[] {
  if (current === undefined) {
    current = list.load();
  }
  return current;
}

/** The kept winds of `place`, the last asked; null without. */
export function surfaceWindsAt(
  place: LatLon | null,
  list: KeptList<KeptSurfaceWinds> = kept,
): KeptSurfaceWinds | null {
  if (place === null) {
    return null;
  }
  return keptNow(list).find((one) => samePlace(one.place, place)) ?? null;
}

export function stillGood(
  winds: KeptSurfaceWinds | null,
  here: LatLon,
  nowMs: number,
): boolean {
  return (
    winds !== null &&
    samePlace(winds.place, here) &&
    nowMs - winds.fetchedAtMs < FRESH_MS
  );
}

/** The winds at `place`, asked unless the kept ones still serve. Never
 * throws: without an answer the kept ones stay. */
export async function refreshSurfaceWinds(
  place: LatLon,
  nowMs: number,
  ask: (at: LatLon) => ReturnType<typeof fetchSurfaceWinds> | null = (at) => {
    const base = apiUrl();
    return base === null ? null : fetchSurfaceWinds(base, at);
  },
  list: KeptList<KeptSurfaceWinds> = kept,
): Promise<"kept" | "fetched" | "failed"> {
  if (stillGood(surfaceWindsAt(place, list), place, nowMs)) {
    return "kept";
  }
  try {
    const asked = ask(place);
    const outcome = asked === null ? null : await asked;
    if (outcome === null || outcome.kind !== "ok") {
      return "failed";
    }
    const next: KeptSurfaceWinds = { place, fetchedAtMs: nowMs, winds: outcome.value };
    const others = keptNow(list).filter((one) => !samePlace(one.place, place));
    current = [next, ...others].slice(0, PLACES_KEPT);
    list.save(current);
    for (const listener of listeners) {
      listener();
    }
    return "fetched";
  } catch {
    return "failed";
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The kept winds of `place`, drawn again when they change. */
export function useSurfaceWinds(place: LatLon | null): KeptSurfaceWinds | null {
  return useSyncExternalStore(subscribe, () => surfaceWindsAt(place));
}

/** For tests: as when the app starts. */
export function resetSurfaceWinds(): void {
  current = undefined;
  listeners.clear();
}

/** The hours to show: from the one now (its hour started) on, `count` of
 * them. */
export function hoursFrom(
  winds: SurfaceWinds,
  nowMs: number,
  count: number,
): SurfaceHour[] {
  return winds.hours
    .filter((hour) => Date.parse(hour.time) > nowMs - 3600_000)
    .slice(0, count);
}

/** "12": a wind in whole knots, as a sailor reads it. */
export function windKnots(ms: number): string {
  return String(Math.round(knots(Math.max(0, ms))));
}
