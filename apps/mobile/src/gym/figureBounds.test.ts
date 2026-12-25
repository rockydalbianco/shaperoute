import { centreShift, figureBounds } from "./figureBounds";
import { MOVE_BOX, type Move, moveOf, MOVES } from "./moves";

// TASK-636: the enlarged figure is put in the middle by what it draws, not
// by its box (seen in the simulator on 2026-12-25: a figure on a bench sat
// low, one at the cables to the right).

const BENCH = moveOf("dumbbell_bench_press")!;
const CABLES = moveOf("cable_lateral_raise")!;

function middleOf(move: Move): [number, number] {
  const { left, top, right, bottom } = figureBounds(move);
  return [(left + right) / 2, (top + bottom) / 2];
}

test("every move draws something, with its edges in order", () => {
  for (const [key, move] of Object.entries(MOVES)) {
    const { left, top, right, bottom } = figureBounds(move);
    expect([key, left < right, top < bottom]).toEqual([key, true, true]);
    expect([key, Number.isFinite(left + top + right + bottom)]).toEqual([key, true]);
  }
});

test("a figure on a bench is low in its box, and is moved up", () => {
  expect(middleOf(BENCH)[1]).toBeGreaterThan(MOVE_BOX / 2);
  expect(centreShift(BENCH, 400)[1]).toBeLessThan(0);
});

test("moved, what is drawn has the same room on both sides and above and below", () => {
  const size = 400;
  const scale = size / MOVE_BOX;
  for (const move of [BENCH, CABLES, MOVES.squat]) {
    const { left, top, right, bottom } = figureBounds(move);
    const [dx, dy] = centreShift(move, size);
    expect(left * scale + dx).toBeCloseTo(size - (right * scale + dx), 6);
    expect(top * scale + dy).toBeCloseTo(size - (bottom * scale + dy), 6);
  }
});

test("the shift grows with the square", () => {
  const [x1, y1] = centreShift(CABLES, 200);
  const [x2, y2] = centreShift(CABLES, 400);
  expect(x2).toBeCloseTo(x1 * 2, 6);
  expect(y2).toBeCloseTo(y1 * 2, 6);
});
