import { ACTIVITIES, RUN_SOURCES } from "@shaperoute/shared-types";

import { ROUTES_ONLY } from "./routesOnly";

/** What of a post says whether it is a run or draws something. */
type PostLike = {
  /** Where it comes from: a run's, or «photos», «sleep», a plan's…, which
   * have no activity either. */
  readonly source?: string | null;
  readonly activity?: string;
  readonly shape?: string | null;
  readonly word?: string | null;
  readonly route_title?: string | null;
  readonly score?: number | null;
  readonly rotation_deg?: number | null;
};

/** The sports MuW for routes only offers: the user's four of 2026-12-27. */
export const KEPT_ACTIVITIES: readonly string[] = [
  "walking",
  "running",
  "cycling",
  "paddling",
];

/** The activities a route may have been drawn for: a drawing stays a drawing,
 * whatever it was followed with, before the four were the only ones. */
const ROUTE_ACTIVITIES: readonly string[] = ACTIVITIES;

/** Whether `activity` is one a route is drawn for. */
export function isRouteActivity(activity: string): boolean {
  return ROUTE_ACTIVITIES.includes(activity);
}

/** Whether what was recorded draws something: it followed a route. */
export function drawsRoute(post: PostLike): boolean {
  return (
    (post.shape ?? null) !== null ||
    (post.word ?? null) !== null ||
    (post.route_title ?? null) !== null ||
    (post.score ?? null) !== null ||
    (post.rotation_deg ?? null) !== null
  );
}

/** Whether the lists show an `activity` that others may see: any, or in MuW
 * for routes only a run, and what `drawn` with another sport a route is made
 * for. */
export function showsInFeed(
  activity: string,
  drawn: boolean,
  routesOnly: boolean = ROUTES_ONLY,
): boolean {
  return !routesOnly || activity === "running" || (drawn && isRouteActivity(activity));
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
  const source = post.source ?? null;
  if (source !== null && !(RUN_SOURCES as readonly string[]).includes(source)) {
    return false;
  }
  return (
    post.activity === undefined || showsInFeed(post.activity, drawsRoute(post), true)
  );
}

/** `posts` as this app shows them: all of them, or the routes' only. */
export function shownPosts<P extends PostLike>(
  posts: readonly P[],
  routesOnly: boolean = ROUTES_ONLY,
): P[] {
  return routesOnly ? posts.filter(isRoutePost) : [...posts];
}

/**
 * Whether one's own `activity` is offered for the Feed: any, or in MuW for
 * routes only one the Feed would show. Posted, any other would be public for
 * the apps of before and nowhere to be seen in this one. An activity calls
 * `title` what a post calls `route_title`.
 */
export function mayBePosted(
  activity: Omit<PostLike, "route_title"> & { readonly title: string | null },
  routesOnly: boolean = ROUTES_ONLY,
): boolean {
  return !routesOnly || isRoutePost({ ...activity, route_title: activity.title });
}

/** How many pages are read, at most, to find something to show. */
export const PAGES_READ_ON = 5;

/**
 * A page of a list with at least one post to show, or the last one: a page
 * `keep` leaves empty is followed by the next, up to `PAGES_READ_ON`, so a
 * list never says it is empty while the API has more. `ask` gets the cursor
 * of the page; an answer that is no page is given back as it is.
 */
export async function readOn<O extends { kind: string }, P extends PostLike>(
  ask: (cursor: string | null) => Promise<O>,
  first: string | null,
  page: (outcome: O) => { posts: readonly P[]; next: string | null } | null,
  withPosts: (outcome: O, posts: P[]) => O,
  keep: (posts: readonly P[]) => P[] = shownPosts,
): Promise<O> {
  let cursor = first;
  for (let read = 1; ; read += 1) {
    const outcome = await ask(cursor);
    const got = page(outcome);
    if (got === null) {
      return outcome;
    }
    const posts = keep(got.posts);
    if (posts.length > 0 || got.next === null || read >= PAGES_READ_ON) {
      return withPosts(outcome, posts);
    }
    cursor = got.next;
  }
}

/** The posts MuW for routes only keeps out of every list, for their owner. */
export function otherPosts<P extends PostLike>(posts: readonly P[]): P[] {
  return posts.filter((post) => !isRoutePost(post));
}
