import { linePoints, monthShort } from "./WaterCharts";

// The charts of «Today» on the water (TASK-533 part C3): where the line's
// points sit, and the months' short names in the app's language.

test("the points left to right, the highest at the top, waves from zero", () => {
  const points = linePoints([0, 5, 10], 200, 88, true);
  expect(points.map((p) => p.x)).toEqual([6, 100, 194]);
  // Zero at the bottom (less half the big dot), ten at the top under the
  // room for its value.
  expect(points[0].y).toBe(82);
  expect(points[2].y).toBeLessThan(points[1].y);
  expect(points[1].y).toBeCloseTo((points[0].y + points[2].y) / 2);
});

test("speeds start a little under the slowest, or the line would lie flat", () => {
  const [slow, fast] = linePoints([12, 14], 200, 88, false);
  expect(slow.y).toBeGreaterThan(fast.y);
  expect(slow.y).toBeLessThan(82);
});

test("nothing to draw before the box is measured; one point in the middle", () => {
  expect(linePoints([3, 4], 0, 88, true)).toEqual([]);
  expect(linePoints([], 200, 88, true)).toEqual([]);
  expect(linePoints([3], 200, 88, true)[0].x).toBe(100);
});

test("a month's short name in the app's language", () => {
  expect(monthShort(2026, 0, "it")).toMatch(/^gen/);
  expect(monthShort(2026, 11, "en")).toBe("Dec");
});
