import type { LatLon } from "@shaperoute/shared-types";

import { metresBetween } from "../map/coordinates";
import { startRing } from "./drawing";
import type { Drawing } from "./edit";
import type { P } from "./geometry";
import { strokesOfLines } from "./matching";
import { fromPlane } from "./plane";
import { strokesOf } from "./strokes";
import { isTapped, tapped, tappedLines } from "./tapped";
import { bent, straightGoneOn, straightStarted } from "./tools";

/** A line tapped point by point with «Line» is anchored with its corners
 * kept (TASK-347 part D, ADR-0300): every tap a point the roads go
 * through, never rounded as a finger's line is. */

const TRENTO: LatLon = [46.0671, 11.1214];

/** An «L» of two sides of 400 m, as three taps on the map. */
const L: LatLon[] = [
  fromPlane(TRENTO, [0, 0]),
  fromPlane(TRENTO, [400, 0]),
  fromPlane(TRENTO, [400, 400]),
];

function nearestTo(line: readonly LatLon[], point: LatLon): number {
  return Math.min(...line.map((one) => metresBetween(one, point)));
}

test("a tapped line keeps its corners; a finger's line is rounded there", () => {
  const [corners] = strokesOf(L, true);
  expect(corners).toHaveLength(3);
  expect(nearestTo(corners, L[1])).toBeLessThan(0.01);
  // The same line drawn with a finger: smoothed, its corner cut by a few
  // metres, never the point tapped.
  const [smooth] = strokesOf(L);
  expect(nearestTo(smooth, L[1])).toBeGreaterThan(1);
});

test("a tapped side longer than a stroke is cut, its corners still there", () => {
  const far = fromPlane(TRENTO, [12_000, 0]);
  const strokes = strokesOf([TRENTO, far], true);
  expect(strokes.length).toBeGreaterThan(1);
  for (const [i, stroke] of strokes.entries()) {
    expect(stroke.length).toBeGreaterThanOrEqual(2);
    if (i > 0) {
      expect(stroke[0]).toEqual(strokes[i - 1][strokes[i - 1].length - 1]);
    }
  }
  expect(strokes[0][0]).toEqual(TRENTO);
  const last = strokes[strokes.length - 1];
  expect(metresBetween(last[last.length - 1], far)).toBeLessThan(0.01);
});

test("the strokes of the lines take the corners line by line", () => {
  const strokes = strokesOfLines([L, L], [false, true]);
  const byLine = (line: number) => strokes.filter((stroke) => stroke.line === line);
  expect(byLine(1)).toHaveLength(1);
  expect(byLine(1)[0].points).toHaveLength(3);
  expect(nearestTo(byLine(0)[0].points, L[1])).toBeGreaterThan(1);
  // Without corners, as before part D.
  expect(strokesOfLines([L])[0].points).toEqual(byLine(0)[0].points);
});

test("the straight tool marks the lines it taps; a corner moved keeps it tapped", () => {
  const started = straightStarted(null, L[0], L[1], 40);
  if ("problem" in started) throw new Error(started.problem);
  const first = started.placed.figure as Drawing;
  expect(tappedLines(first)).toEqual([false, true]);

  const gone = straightGoneOn(first, { index: 0, from: 0 }, [1, 1], 0.05);
  if ("problem" in gone) throw new Error(gone.problem);
  expect(tappedLines(gone.drawing)).toEqual([false, true]);

  // Since part E2 a tapped line held does not bend: its corner moves, and
  // the line is still tapped.
  const result = bent(gone.drawing, [1, 0], [1.2, -0.2], 0.3);
  if (result === null || "problem" in result) throw new Error("not bent");
  expect(isTapped(result.drawing.details[0])).toBe(true);
});

test("a line tapped on a drawing is marked, the drawing's own lines are not", () => {
  const line: P[] = Array.from({ length: 20 }, (_, i) => [i / 19 - 0.5, 0]);
  const drawing: Drawing = {
    kind: "drawing",
    outline: startRing(line[0], line[1], 1),
    details: [line],
    linked: [false],
  };
  const placed = { figure: drawing, centre: TRENTO, unitM: 500 };
  const started = straightStarted(
    { placed, drawing },
    fromPlane(TRENTO, [0, 300]),
    fromPlane(TRENTO, [300, 300]),
    40,
  );
  if ("problem" in started) throw new Error(started.problem);
  expect(tappedLines(started.placed.figure)).toEqual([false, false, true]);
  expect(tappedLines({ kind: "shape", shape: "heart" })).toEqual([]);
  expect(isTapped(tapped([[0, 0]]))).toBe(true);
});
