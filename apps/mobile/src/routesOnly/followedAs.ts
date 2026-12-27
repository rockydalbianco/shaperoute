import { ACTIVITIES, type Activity } from "@shaperoute/shared-types";

import { ROUTES_ONLY } from "./routesOnly";

/** What a route drawn for a sport gone is followed with: on foot what goes on
 * foot, by bike what goes by bike. No entry, and none of the four: MuW for
 * routes only does not follow it, and its GPX stays. */
const FOLLOWED_AS: Partial<Record<Activity, Activity>> = {
  running: "running",
  walking: "walking",
  cycling: "cycling",
  paddling: "paddling",
  hiking: "walking",
  snowshoeing: "walking",
  gravel_biking: "cycling",
  mountain_biking: "cycling",
  e_biking: "cycling",
};

/**
 * What a route made for `activity` is followed with: itself, or in MuW for
 * routes only one of its four sports. Null when it cannot be followed here:
 * a swim, skates, a wheelchair. Undefined stays undefined: a run's.
 */
export function followedAs(
  activity: Activity | undefined,
  routesOnly: boolean = ROUTES_ONLY,
): Activity | null | undefined {
  return routesOnly && activity !== undefined
    ? (FOLLOWED_AS[activity] ?? null)
    : activity;
}

/** Whether a route made for `activity`, as the API says it, has a «Start» in
 * this app. */
export function mayBeFollowed(
  activity: string | null | undefined,
  routesOnly: boolean = ROUTES_ONLY,
): boolean {
  return (
    !routesOnly ||
    activity === undefined ||
    activity === null ||
    activity in FOLLOWED_AS
  );
}

/** The other activities whose routes are followed with `activity`: a hike's
 * with a walk. None out of MuW for routes only. */
export function followedWith(
  activity: string,
  routesOnly: boolean = ROUTES_ONLY,
): Activity[] {
  return routesOnly
    ? ACTIVITIES.filter(
        (other) => other !== activity && FOLLOWED_AS[other] === activity,
      )
    : [];
}
