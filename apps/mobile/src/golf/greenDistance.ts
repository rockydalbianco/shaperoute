import type { LatLon } from "@shaperoute/shared-types";
import type { GolfCourse, GolfGreen } from "@shaperoute/shared-types/src/golf";

import { metresBetween } from "../map/coordinates";

/**
 * «To the green» (TASK-552 part C3, ADR-0436): the distance from the
 * phone's position to the front, middle and back of the green of the hole
 * being played, when OpenStreetMap has its green (api/golfCourses.ts). All
 * on the phone: the API never learns where the player is on the course.
 * Metres, rounded to the metre; null when the hole has no green or the
 * position is not known.
 */

export type GreenDistances = { front: number; middle: number; back: number };

/** The green of hole `number` on `course`; null when the map has none. */
export function greenOf(course: GolfCourse | null, number: number): GolfGreen | null {
  return course?.holes.find((hole) => hole.number === number)?.green ?? null;
}

/** The distances from `position` to `green`. */
export function greenDistances(
  position: LatLon | null,
  green: GolfGreen | null,
): GreenDistances | null {
  if (position === null || green === null) {
    return null;
  }
  return {
    front: Math.round(metresBetween(position, green.front)),
    middle: Math.round(metresBetween(position, green.middle)),
    back: Math.round(metresBetween(position, green.back)),
  };
}

/** The pars the map gives, hole number → par (golfState.newGolfRound). */
export function parsOf(course: GolfCourse | null): Record<number, number> {
  const pars: Record<number, number> = {};
  for (const hole of course?.holes ?? []) {
    pars[hole.number] = hole.par;
  }
  return pars;
}
