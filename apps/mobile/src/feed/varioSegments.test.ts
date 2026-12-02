import type { LatLon } from "@shaperoute/shared-types";

import { thumbSegments } from "../explore/RouteThumb";
import { vario } from "../theme/tokens";
import { pieceVario, thermalDots, varioSegments } from "./varioSegments";

// Four equal steps east along a parallel, then nothing else.
const LINE: LatLon[] = [
  [46, 11.0],
  [46, 11.01],
  [46, 11.02],
  [46, 11.03],
  [46, 11.04],
];

test("each piece reads the vario at the share of the way of its middle", () => {
  // Nine values from the first point to the last: the pieces' middles are
  // at 1/8, 3/8, 5/8 and 7/8 of the way, values 1, 3, 5 and 7.
  const values = pieceVario(LINE, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  expect(values.slice(1)).toEqual([1, 3, 5, 7]);
  expect(Number.isNaN(values[0])).toBe(true);
});

test("a single value colours the whole line; none gives nothing", () => {
  expect(pieceVario(LINE, [2.5]).slice(1)).toEqual([2.5, 2.5, 2.5, 2.5]);
  expect(pieceVario(LINE, [])).toEqual([]);
  expect(pieceVario([[46, 11]], [1])).toEqual([]);
});

test("the coloured pieces are exactly where the plain line's are", () => {
  const plain = thumbSegments(LINE, 300, 200, 20);
  const coloured = varioSegments(LINE, [-3, -3, -3, -1, -1, 0, 1, 1, 3], 300, 200, 20);
  const where = (s: { left: number; top: number }) =>
    `${s.left.toFixed(3)},${s.top.toFixed(3)}`;
  expect(coloured.map(where).sort()).toEqual(plain.map(where).sort());
  // Climbing and sinking each in the flight map's colour.
  expect(new Set(coloured.map((s) => s.colour))).toEqual(
    new Set([vario.sinkStrong, vario.sink, vario.level, vario.climb]),
  );
});

test("a gap of the line stays a gap in every colour", () => {
  const coloured = varioSegments(LINE, [1, 1, 1, 1, 1], 300, 200, 20, [2]);
  expect(coloured).toHaveLength(3);
  expect(coloured.every((s) => s.colour === vario.climb)).toBe(true);
});

test("each run of climbing pieces is one dot, in its best climb's colour", () => {
  // Pieces read values 1, 3, 5, 7 of nine: climb, sink, climb strong, climb.
  const dots = thermalDots(LINE, [0, 1, 0, -1, 0, 3, 0, 0.8, 0], 300, 200, 20);
  expect(dots.map((d) => d.colour)).toEqual([vario.climb, vario.climbStrong]);
  // The second run is pieces 3 and 4: its middle is piece 4 (rounded up).
  const plain = thumbSegments(LINE, 300, 200, 20);
  expect(dots[0].x).toBeCloseTo(plain[0].left + plain[0].length / 2, 3);
  expect(dots[1].x).toBeCloseTo(plain[3].left + plain[3].length / 2, 3);
});

test("no climb, no dot; a gap is never a dot", () => {
  expect(thermalDots(LINE, [-1, -1, -1], 300, 200, 20)).toEqual([]);
  expect(thermalDots(LINE, [2, 2, 2, 2, 2], 300, 200, 20, [1, 2, 3, 4])).toEqual([]);
});
