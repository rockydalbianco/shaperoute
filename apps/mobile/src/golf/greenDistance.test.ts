import courses from "@shaperoute/shared-types/fixtures/golf-courses.json";
import type { GolfCourses } from "@shaperoute/shared-types/src/golf";

import { greenDistances, greenOf, parsOf } from "./greenDistance";

// «To the green» (TASK-552 part C3): the distances to the front, middle and
// back of the green of the hole being played, on the phone alone.

const example = courses as GolfCourses;
const [course, plain] = example.courses;

test("the green of a hole, when the map has it", () => {
  expect(greenOf(course, 1)).toEqual(course.holes[0].green);
  expect(greenOf(course, 3)).toBeNull();
  expect(greenOf(course, 9)).toBeNull();
  expect(greenOf(plain, 1)).toBeNull();
  expect(greenOf(null, 1)).toBeNull();
});

test("standing on the middle, the front and back are on either side", () => {
  const green = greenOf(course, 1);
  const middle = green!.middle;
  const away = greenDistances(middle, green);
  expect(away?.middle).toBe(0);
  expect(away!.front).toBeGreaterThan(0);
  expect(away!.back).toBeGreaterThan(0);
  // From before the front, the front is the nearest and the back the farthest.
  const before: [number, number] = [
    2 * green!.front[0] - middle[0],
    2 * green!.front[1] - middle[1],
  ];
  const from = greenDistances(before, green)!;
  expect(from.front).toBeLessThan(from.middle);
  expect(from.middle).toBeLessThan(from.back);
  expect(Number.isInteger(from.front)).toBe(true);
});

test("without a position or a green, no distance", () => {
  expect(greenDistances(null, greenOf(course, 1))).toBeNull();
  expect(greenDistances([46, 11], null)).toBeNull();
});

test("the pars the map gives, hole by hole", () => {
  expect(parsOf(course)).toEqual(
    Object.fromEntries(course.holes.map((hole) => [hole.number, hole.par])),
  );
  expect(parsOf(null)).toEqual({});
});
