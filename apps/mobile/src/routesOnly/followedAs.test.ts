import { ACTIVITIES, type Activity } from "@shaperoute/shared-types";

import { MAX_WATCH_POINTS, watchRouteOf } from "../watch/watchRoute";
import { WATCH_SPORTS } from "../watch/watchSports";
import { followedAs, followedWith, mayBeFollowed } from "./followedAs";
import { KEPT_ACTIVITIES } from "./routePosts";

jest.mock("./routesOnly", () => ({ ROUTES_ONLY: true }));

test("a route is followed with one of the four sports, or not at all", () => {
  const as = Object.fromEntries(ACTIVITIES.map((one) => [one, followedAs(one)]));
  expect(as).toEqual({
    running: "running",
    walking: "walking",
    cycling: "cycling",
    paddling: "paddling",
    hiking: "walking",
    snowshoeing: "walking",
    gravel_biking: "cycling",
    mountain_biking: "cycling",
    e_biking: "cycling",
    swimming: null,
    inline_skating: null,
    wheelchair: null,
  });
  // A route without an activity is a run's, as before.
  expect(followedAs(undefined)).toBeUndefined();
  expect(mayBeFollowed(undefined)).toBe(true);
  expect(mayBeFollowed("swimming")).toBe(false);
  // Out of MuW for routes only each is followed as it was drawn.
  expect(followedAs("swimming", false)).toBe("swimming");
  expect(followedWith("walking", false)).toEqual([]);
});

const route = (activity: Activity) => ({
  key: "r",
  title: "Heart",
  activity,
  distanceM: 5_000,
  points: [
    [46, 11],
    [46.01, 11.01],
  ] as [number, number][],
  directions: [],
});

test("to the watch goes what the route is followed with", () => {
  expect(watchRouteOf(route("hiking"))).toMatchObject({
    activity: "walking",
    ride: false,
  });
  expect(watchRouteOf(route("mountain_biking"))).toMatchObject({
    activity: "cycling",
    ride: true,
  });
  expect(watchRouteOf(route("swimming"))).toBeNull();
  expect(MAX_WATCH_POINTS).toBeGreaterThan(2);
});

test("the favorites already on the watch find their sport there", () => {
  const takes = (activity: string) =>
    WATCH_SPORTS.filter(
      (sport) =>
        sport.onWatch &&
        (sport.activity === activity ||
          (sport.follows as readonly string[] | undefined)?.includes(activity) ===
            true),
    ).map((sport) => sport.activity);
  for (const activity of ACTIVITIES) {
    const as = followedAs(activity);
    expect(takes(activity)).toEqual(as === null ? [] : [as]);
  }
  for (const { activity, follows } of WATCH_SPORTS) {
    if (!KEPT_ACTIVITIES.includes(activity)) {
      expect(follows).toBeUndefined();
    }
  }
});
