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

/** Whether the map has `course` whole with nine holes, 1 to 9: one with a
 * few of its holes on the map says nothing of how many it has. */
export function isNineHoles(course: GolfCourse | null): boolean {
  const numbers = new Set(course?.holes.map((hole) => hole.number));
  return numbers.size === 9 && [...numbers].every((one) => one >= 1 && one <= 9);
}

/** The green of hole `number` on `course`; null when the map has none. On a
 * course of nine holes gone round twice, hole 10 is the first again. */
export function greenOf(course: GolfCourse | null, number: number): GolfGreen | null {
  const played = number > 9 && isNineHoles(course) ? number - 9 : number;
  return course?.holes.find((hole) => hole.number === played)?.green ?? null;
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

/** The pars the map gives, hole number → par (golfState.newGolfRound); on
 * a course of nine holes, for the second time round too. */
export function parsOf(course: GolfCourse | null): Record<number, number> {
  const pars: Record<number, number> = {};
  const twice = isNineHoles(course);
  for (const hole of course?.holes ?? []) {
    pars[hole.number] = hole.par;
    if (twice) {
      pars[hole.number + 9] = hole.par;
    }
  }
  return pars;
}
