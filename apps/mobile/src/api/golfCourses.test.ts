import courses from "@shaperoute/shared-types/fixtures/golf-courses.json";

import { answers as answered, apiError } from "../account/testing";
import {
  coursesFound,
  fetchGolfCourses,
  isGolfCourses,
  roundedPoint,
} from "./golfCourses";

const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);

// The golf courses near the player (TASK-552 parts C2 and C3): the point
// leaves the phone rounded, never while golf is off, and no answer is a
// round without a course.

const API = "http://api";
const [first] = courses.courses;

test("the contract's example passes the guard, odd ones do not", () => {
  expect(isGolfCourses(courses)).toBe(true);
  expect(isGolfCourses({ courses: [{ ...first, id: "node/1" }] })).toBe(false);
  expect(isGolfCourses({ courses: Array(6).fill(first) })).toBe(false);
  expect(
    isGolfCourses({
      courses: [{ ...first, holes: [{ number: 1, par: 4, green: { front: [1] } }] }],
    }),
  ).toBe(false);
  expect(isGolfCourses({})).toBe(false);
});

test("off, the API is never asked", async () => {
  const fetchFn = answers();
  const got = await fetchGolfCourses(
    API,
    "token",
    [46.0671234, 11.1214567],
    { fetchFn },
    false,
  );
  expect(got).toEqual({ kind: "off" });
  expect(fetchFn).not.toHaveBeenCalled();
  expect(coursesFound(got)).toEqual([]);
});

test("on, the point goes rounded to 3 decimals", async () => {
  const fetchFn = answers({ status: 200, body: courses });
  const got = await fetchGolfCourses(
    API,
    "token",
    [46.0671234, 11.1214567],
    { fetchFn },
    true,
  );
  expect(fetchFn.mock.calls[0][0]).toBe(
    "http://api/golf-courses?lat=46.067&lon=11.121",
  );
  expect(coursesFound(got)).toEqual(courses.courses);
  expect(roundedPoint([-33.86789, 151.20999])).toEqual([-33.868, 151.21]);
});

test("Overpass away (503) or too many looks (429): no course, the round goes on", async () => {
  const fetchFn = answers(
    { status: 503, body: apiError("map_data_unavailable") },
    {
      status: 429,
      body: apiError("too_many_requests"),
      headers: { "Retry-After": "30" },
    },
  );
  for (let i = 0; i < 2; i += 1) {
    const got = await fetchGolfCourses(API, "token", [46, 11], { fetchFn }, true);
    expect(coursesFound(got)).toEqual([]);
  }
});
