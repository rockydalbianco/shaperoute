import { ACTIVITIES } from "@shaperoute/shared-types";

import { ROUTES_ONLY } from "./routesOnly";

/** What of a post says whether it is a run or draws something. */
type PostLike = {
  readonly activity?: string;
  readonly shape?: string | null;
  readonly word?: string | null;
  readonly route_title?: string | null;
  readonly score?: number | null;
  readonly rotation_deg?: number | null;
};

/** The activities a route is drawn for: a run among them. */
const ROUTE_ACTIVITIES: readonly string[] = ACTIVITIES;

/** Whether `activity` is one a route is drawn for. */
export function isRouteActivity(activity: string): boolean {
  return ROUTE_ACTIVITIES.includes(activity);
}

/**
 * Whether a post stays in MuW for routes only: a run, with or without a
 * drawing, or a drawing made with another sport (a ride that follows a
 * heart). A ride, a walk or a swim that draws nothing does not, nor does a
 * post of another sport or without an activity (photos, a plan, a recipe).
 * The API leaves out the kinds the app does not say it reads
 * (`api/reads.ts`); what it cannot tell apart, a ride with and without a
 * route, is told here.
 */
export function isRoutePost(post: PostLike): boolean {
  if (post.activity === undefined || post.activity === "running") {
    return true;
  }
  const draws =
    (post.shape ?? null) !== null ||
    (post.word ?? null) !== null ||
    (post.route_title ?? null) !== null ||
    (post.score ?? null) !== null ||
    (post.rotation_deg ?? null) !== null;
  return draws && isRouteActivity(post.activity);
}

/** `posts` as this app shows them: all of them, or the routes' only. */
export function shownPosts<P extends PostLike>(
  posts: readonly P[],
  routesOnly: boolean = ROUTES_ONLY,
): P[] {
  return routesOnly ? posts.filter(isRoutePost) : [...posts];
}
