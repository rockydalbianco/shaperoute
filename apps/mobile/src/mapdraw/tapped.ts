import type { Figure, Unit } from "./figure";

/**
 * The lines of a drawing tapped point by point with «Line» (TASK-347 part
 * D, ADR-0300): anchored to the roads with their corners kept, never
 * smoothed as a finger's line is (strokes.ts). Known by the array itself, as
 * the drawing keeps a line it does not change: a line bent, rubbed out or
 * drawn again is a new array, and a finger's line again.
 */
const TAPPED = new WeakSet<readonly Unit[]>();

/** `line`, known from now on as tapped. */
export function tapped<T extends readonly Unit[]>(line: T): T {
  TAPPED.add(line);
  return line;
}

/** Whether `line` was tapped point by point. */
export function isTapped(line: readonly Unit[]): boolean {
  return TAPPED.has(line);
}

/** Line by line, as `lookOf` gives the lines of `figure`, whether each was
 * tapped: only a drawing's may be. */
export function tappedLines(figure: Figure): boolean[] {
  if (figure.kind !== "drawing") {
    return [];
  }
  return [figure.outline, ...figure.details].map(isTapped);
}

/** Whether `figure` has a line tapped point by point, whose corners move
 * one by one with «Move» (TASK-347 part E2). */
export function hasTapped(figure: Figure): boolean {
  return tappedLines(figure).some(Boolean);
}
