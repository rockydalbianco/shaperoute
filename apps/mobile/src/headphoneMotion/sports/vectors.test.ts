import {
  across,
  cross,
  dot,
  length,
  mainAxis,
  minus,
  plus,
  scaled,
  unit,
} from "./vectors";

// Three numbers along the headphone's axes (TASK-627).

test("the plain sums and products", () => {
  expect(dot([1, 2, 3], [4, -5, 6])).toBe(12);
  expect(cross([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
  expect(plus([1, 2, 3], [1, 1, 1])).toEqual([2, 3, 4]);
  expect(minus([1, 2, 3], [1, 1, 1])).toEqual([0, 1, 2]);
  expect(scaled([1, -2, 3], 2)).toEqual([2, -4, 6]);
  expect(length([3, 4, 12])).toBe(13);
  expect(unit([0, 0, 0])).toBeNull();
  const one = unit([0, 3, 4]);
  expect(one?.[1] ?? 0).toBeCloseTo(0.6, 9);
  expect(one?.[2] ?? 0).toBeCloseTo(0.8, 9);
  expect(length(one ?? [0, 0, 0])).toBeCloseTo(1, 9);
  // Across an axis: nothing is left along it.
  const left = across([3, 4, 5], [0, 0, 1]);
  expect(left).toEqual([3, 4, 0]);
});

test("the axis the vectors lie along most, and how much", () => {
  const want = [1 / 3, 2 / 3, 2 / 3] as const;
  const vectors = Array.from({ length: 200 }, (_, index) => {
    const size = 50 * Math.sin(index * 0.7);
    return [
      want[0] * size + 0.5 * Math.sin(index),
      want[1] * size + 0.5 * Math.cos(index * 1.3),
      want[2] * size,
    ] as const;
  });
  const found = mainAxis(vectors);
  expect(found).not.toBeNull();
  expect(found?.axis[0] ?? 0).toBeCloseTo(want[0], 2);
  expect(found?.axis[1] ?? 0).toBeCloseTo(want[1], 2);
  expect(found?.axis[2] ?? 0).toBeCloseTo(want[2], 2);
  expect(found?.share ?? 0).toBeGreaterThan(0.99);
});

test("which of its two ways the axis points says nothing: always the same one", () => {
  const one = mainAxis([
    [0, 0, -4],
    [0, 0.1, 5],
  ]);
  const other = mainAxis([
    [0, 0, 4],
    [0, -0.1, -5],
  ]);
  expect(one?.axis[2] ?? 0).toBeGreaterThan(0.99);
  expect(other?.axis[2] ?? 0).toBeGreaterThan(0.99);
});

test("every way the same: a third each; nothing at all: no axis", () => {
  const even = mainAxis([
    [2, 0, 0],
    [0, 2, 0],
    [0, 0, 2],
  ]);
  expect(even?.share ?? 0).toBeCloseTo(1 / 3, 6);
  expect(mainAxis([])).toBeNull();
  expect(mainAxis([[0, 0, 0]])).toBeNull();
});
