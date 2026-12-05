import { startRing } from "./drawing";
import type { Drawing } from "./edit";
import type { P } from "./geometry";
import { hasTapped, isTapped, tapped } from "./tapped";
import { bent } from "./tools";

/** A corner of a line tapped point by point, held still with «Move» and
 * dragged, moves alone (TASK-347 part E2, ADR-0300): the sides either side
 * of it follow straight, every other corner stays, and the line is still
 * tapped, so its corners stay kept on the roads. */

/** The square from (-1, -1) to (1, 1), closed. */
const SQUARE: P[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
];

/** A «Z» tapped point by point, hung on its small ring as an open line. */
function tappedZ(): Drawing {
  const line = tapped<P[]>([
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]);
  return {
    kind: "drawing",
    outline: startRing(line[0], line[1], 2),
    details: [line],
    linked: [false],
  };
}

function drawingOf(result: ReturnType<typeof bent>): Drawing {
  if (result === null || "problem" in result) {
    throw new Error("not moved");
  }
  return result.drawing;
}

test("a tapped corner held moves alone; the others stay where they were", () => {
  const moved = drawingOf(bent(tappedZ(), [1, 1], [1.4, 1.3], 0.1));
  const [line] = moved.details;
  expect(line).toEqual([
    [-1, 1],
    [1.4, 1.3],
    [-1, -1],
    [1, -1],
  ]);
  expect(isTapped(line)).toBe(true);
  expect(hasTapped(moved)).toBe(true);
});

test("held between two corners, a tapped line gets a new corner there, and only it moves", () => {
  const moved = drawingOf(bent(tappedZ(), [0, 1], [0, 1.5], 0.1));
  const [line] = moved.details;
  expect(line).toEqual([
    [-1, 1],
    [0, 1.5],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]);
  expect(isTapped(line)).toBe(true);
});

test("a finger's line held still bends as before, along the line", () => {
  const z = tappedZ();
  const [first, ...rest] = z.details[0];
  // Drawn with a finger: a point just before the corner, as a stroke has.
  const drawn: Drawing = { ...z, details: [[first, [0.8, 1], ...rest]] };
  expect(hasTapped(drawn)).toBe(false);
  const [line] = drawingOf(bent(drawn, [1, 1], [1.4, 1.3], 0.1)).details;
  expect(isTapped(line)).toBe(false);
  expect(line[2]).toEqual([1.4, 1.3]);
  // The point next to it went some of the way too.
  expect(line[1][1]).toBeGreaterThan(1);
  expect(line[1][1]).toBeLessThan(1.3);
});

test("a tapped outline: its first corner moved closes the ring there still", () => {
  const square: Drawing = {
    kind: "drawing",
    outline: tapped([...SQUARE]),
    details: [],
    linked: [],
  };
  const moved = drawingOf(bent(square, [-1, -1], [-1.2, -1.3], 0.1));
  expect(moved.outline).toEqual([
    [-1.2, -1.3],
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1.2, -1.3],
  ]);
  expect(isTapped(moved.outline)).toBe(true);
  // Dragged across the square, the outline would cross itself: refused.
  expect(bent(square, [1, 1], [-1.5, -0.5], 0.1)).toEqual({ problem: "crosses" });
});

test("the start of a tapped line, where it hangs, does not move", () => {
  expect(bent(tappedZ(), [-1, 1], [-1.5, 1.5], 0.1)).toBeNull();
});
