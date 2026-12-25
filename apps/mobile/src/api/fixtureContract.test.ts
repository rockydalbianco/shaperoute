/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

import approveFollowers from "@shaperoute/shared-types/fixtures/approve-followers.json";
import commentError from "@shaperoute/shared-types/fixtures/comment-error.json";
import courtMatchList from "@shaperoute/shared-types/fixtures/court-match-list.json";
import drawingSki from "@shaperoute/shared-types/fixtures/drawing-ski.json";
import drawingSleep from "@shaperoute/shared-types/fixtures/drawing-sleep.json";
import drawingsDetails from "@shaperoute/shared-types/fixtures/drawings-details.json";
import feedFollowing from "@shaperoute/shared-types/fixtures/feed-following.json";
import flightBests from "@shaperoute/shared-types/fixtures/flight-bests.json";
import flightSplit from "@shaperoute/shared-types/fixtures/flight-split.json";
import golfCourses from "@shaperoute/shared-types/fixtures/golf-courses.json";
import golfRound from "@shaperoute/shared-types/fixtures/golf-round.json";
import golfRoundList from "@shaperoute/shared-types/fixtures/golf-round-list.json";
import groupActivity from "@shaperoute/shared-types/fixtures/group-activity.json";
import liveView from "@shaperoute/shared-types/fixtures/live-view.json";
import liveViewVideo from "@shaperoute/shared-types/fixtures/live-view-video.json";
import myDrawingImported from "@shaperoute/shared-types/fixtures/my-drawing-imported.json";
import newAccountError from "@shaperoute/shared-types/fixtures/new-account-error.json";
import plannedLive from "@shaperoute/shared-types/fixtures/planned-live.json";
import recommendedBike from "@shaperoute/shared-types/fixtures/recommended-route-bike.json";
import recommendedPenUp from "@shaperoute/shared-types/fixtures/recommended-route-pen-up.json";
import resortPosts from "@shaperoute/shared-types/fixtures/resort-posts.json";
import routeJobFirst from "@shaperoute/shared-types/fixtures/route-job-first.json";
import routeJobRunning from "@shaperoute/shared-types/fixtures/route-job-running.json";
import routeResultAnchored from "@shaperoute/shared-types/fixtures/route-result-anchored.json";
import routeResultPaddling from "@shaperoute/shared-types/fixtures/route-result-paddling.json";
import runPostFlight from "@shaperoute/shared-types/fixtures/run-post-flight.json";

import { isRecommendedDetail } from "../explore/recommendedRoutes";
import { isLiveItem, isView } from "../liveShare/liveShareApi";
import { isRunPost } from "./activities";
import { isApproveFollowersSwitch } from "./approveFollowers";
import { isCourtMatchList } from "./courtMatches";
import { isDrawing, isDrawingsPage, isMyDrawing } from "./drawings";
import { isFeedPage } from "./feed";
import { isFlightBests } from "./flightBests";
import { isGolfCourses } from "./golfCourses";
import { isGolfRound, isGolfRoundList } from "./golfRounds";
import { isResortPostsPage } from "./resortFollows";
import { isApiError, isRouteJob, isRouteResult, withKnownTurns } from "./routes";
import { isFlightSplit } from "./runStats";

/**
 * Every server answer in `packages/shared-types/fixtures` that the app reads
 * goes through the guard the app checks it with (TASK-575 B1). A server
 * change that the app would refuse turns this test red instead of making the
 * phone answer «bad answer».
 *
 * Every answer passes `withKnownTurns` first, as `call` in `routes.ts` does
 * with every body the app gets.
 */

type Guard = (body: unknown) => boolean;

const ANSWERS: readonly [name: string, fixture: unknown, guard: Guard][] = [
  ["approve-followers", approveFollowers, isApproveFollowersSwitch],
  ["comment-error", commentError, isApiError],
  ["court-match-list", courtMatchList, isCourtMatchList],
  ["golf-courses", golfCourses, isGolfCourses],
  ["golf-round", golfRound, isGolfRound],
  ["golf-round-list", golfRoundList, isGolfRoundList],
  ["new-account-error", newAccountError, isApiError],
  ["drawing-ski", drawingSki, isDrawing],
  ["drawing-sleep", drawingSleep, isDrawing],
  ["drawings-details", drawingsDetails, isDrawingsPage],
  ["my-drawing-imported", myDrawingImported, isMyDrawing],
  ["feed-following", feedFollowing, isFeedPage],
  ["group-activity", groupActivity, isFeedPage],
  ["flight-bests", flightBests, isFlightBests],
  ["flight-split", flightSplit, isFlightSplit],
  ["live-view", liveView, isView],
  ["live-view-video", liveViewVideo, isView],
  ["planned-live", plannedLive, isLiveItem],
  ["recommended-route-bike", recommendedBike, isRecommendedDetail],
  ["recommended-route-pen-up", recommendedPenUp, isRecommendedDetail],
  ["resort-posts", resortPosts, isResortPostsPage],
  ["route-job-first", routeJobFirst, isRouteJob],
  ["route-job-running", routeJobRunning, isRouteJob],
  ["route-result-anchored", routeResultAnchored, isRouteResult],
  ["route-result-paddling", routeResultPaddling, isRouteResult],
  ["run-post-flight", runPostFlight, isRunPost],
];

test.each(ANSWERS)("the app accepts the server answer %s", (_name, fixture, guard) => {
  expect(guard(withKnownTurns(fixture))).toBe(true);
});

test("the first route of a job asked with ?first=1 can be drawn", () => {
  const job = withKnownTurns(routeJobFirst) as { first?: unknown };
  expect(isRouteResult(job.first)).toBe(true);
});

/**
 * Fixtures that are no answer the app reads: requests and push data are
 * checked by the API's tests (by name, below); these are contract constants,
 * requests with an answer-like name, what the server sends to Strava, and
 * an answer no app screen asks for yet.
 */
const NOT_READ_BY_THE_APP = new Set([
  // Contract constants, checked by packages/shared-types and the API.
  "contract",
  "directions",
  "edit-reasons",
  "image-limits",
  "image-reasons",
  "route-alternatives",
  "route-job-statuses",
  "run-activities",
  "shape-reading-limits",
  // Bodies the app sends, despite the name.
  "gym-session-heart",
  // A workout, a session and a swim added from Apple Health (TASK-672
  // part S): the form that sends them is part A.
  "gym-session-health",
  "pool-swim-health",
  "stretch-session-health",
  "gym-session-stretch",
  "pool-swim-heart",
  "yoga-session",
  // A run indoors added from Apple Health (TASK-672 part S2): sent by
  // part A2.
  "indoor-run",
  // No app screen draws on the pitch yet (TASK-552 part I3 reads it).
  "pitch-shape",
  // Nor does a chat show an outing yet (TASK-592 part E4b reads it).
  "message-outing",
  // Nor does a sheet add a video to a live yet (TASK-667 part B2 reads it).
  "live-video-state",
  // What the server sends to Strava.
  "strava-send-description",
  "strava-send-post",
  // No app screen asks for the sign-in providers yet.
  "sign-in-providers",
  // The safety check-in has no app screen yet (TASK-597 part C reads them).
  "safety-checkin",
  "safety-checkin-open",
  "safety-contacts",
  "safety-live-view",
  "safety-requests",
  // Nor does any app plan sailing yet (TASK-533 part G3 reads it).
  "api-error-sea-distance",
  // No app screen shows the answers to a group's question yet (TASK-656
  // part B reads it).
  "group-askers",
  // Nor does the app post a «Prevention» routine yet (TASK-634 part D reads
  // it).
  "my-prevention-post",
]);

const isRequestOrPush = (name: string): boolean => /request|push-data/.test(name);

const APP = join(__dirname, "..", "..");
const FIXTURES = join(APP, "..", "..", "packages", "shared-types", "fixtures");
const SKIPPED = new Set(["node_modules", "ios", "android", ".expo"]);

function appTests(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    if (SKIPPED.has(name)) {
      return [];
    }
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return appTests(path);
    }
    return /\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

test("every answer fixture is read by an app test or listed as not an app answer", () => {
  const read = new Set<string>();
  for (const path of appTests(APP)) {
    for (const match of readFileSync(path, "utf8").matchAll(
      /fixtures\/([\w.-]+)\.json/g,
    )) {
      read.add(match[1]);
    }
  }
  const fixtures = readdirSync(FIXTURES)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length));
  expect(fixtures.length).toBeGreaterThan(300);
  const unread = fixtures.filter(
    (name) =>
      !read.has(name) && !isRequestOrPush(name) && !NOT_READ_BY_THE_APP.has(name),
  );
  expect(unread).toEqual([]);
  // A name listed here that a test now reads, or that no longer exists,
  // leaves the list.
  const stale = [...NOT_READ_BY_THE_APP].filter(
    (name) => read.has(name) || !fixtures.includes(name),
  );
  expect(stale).toEqual([]);
});
