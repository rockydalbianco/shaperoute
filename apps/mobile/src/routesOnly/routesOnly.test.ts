import { ACTIVITIES } from "@shaperoute/shared-types";

import { ROUTE_READS, readsHeaders, readsHeadersWith } from "../api/reads";
import { addToFeedEntries } from "../feed/addToFeedEntries";
import { sportOfActivity } from "../groupRuns/recordDoor";
import {
  ALL_SPORTS,
  canChoose,
  mayGoWithoutRoute,
  runActivityOf,
  SPORTS,
} from "../settings/sport";
import { modeOf } from "../trainingmode/trainingMode";
import { WATCH_SPORTS } from "../watch/watchSports";
import { isRoutePost, shownPosts } from "./routePosts";

// MuW for routes only, as the public app is (the user's choice of
// 2026-12-27).
jest.mock("./routesOnly", () => ({ ROUTES_ONLY: true }));

const HEADER = "X-MuW-Reads";
const said = (path?: string) => readsHeaders(path)[HEADER].split(",");

test("the public app is for routes only", () => {
  const real = jest.requireActual<typeof import("./routesOnly")>("./routesOnly");
  expect(real.ROUTES_ONLY).toBe(true);
});

test("the sports offered are the ones a route is drawn for", () => {
  const offered = SPORTS.filter(({ ready }) => ready).map(({ id }) => id);
  expect(offered).toEqual([
    "walk",
    "run",
    "hike",
    "bike",
    "gravel",
    "mtb",
    "roller",
    "wheelchair",
    "paddle",
    "swim",
    "snowshoe",
  ]);
  for (const { id } of SPORTS) {
    expect(ACTIVITIES as readonly string[]).toContain(runActivityOf(id));
  }
});

test("no sport offered opens a mode of its own", () => {
  for (const { id } of SPORTS) {
    expect(modeOf(id)).toBe("app");
  }
});

test("a sport chosen before and gone cannot be chosen: the phone reads «Run»", () => {
  for (const gone of ["gym", "ski", "yoga", "stretch", "paragliding", "tennis"]) {
    expect(canChoose(gone)).toBe(false);
  }
});

test("only a run goes without a route, alone or with a group", () => {
  const free = ALL_SPORTS.filter(({ id }) => mayGoWithoutRoute(id)).map(({ id }) => id);
  expect(free).toEqual(["run"]);
  expect(sportOfActivity("running")).toBe("run");
  expect(sportOfActivity("cycling")).toBeNull();
  expect(sportOfActivity("skiing")).toBeNull();
});

test("the lists of posts ask for the routes' activities and nothing else", () => {
  for (const path of ["", "/feed", "/users/ada/drawings", "/search/drawings"]) {
    const kinds = said(path);
    expect(kinds).toEqual(expect.arrayContaining(["walking", "swimming", "trackless"]));
    for (const gone of [
      "gym",
      "skiing",
      "yoga",
      "stretching",
      "paragliding",
      "tennis",
      "pool",
      "indoor",
      "photos",
      "plans",
      "routines",
      "recipes",
      "prevention",
      "sleep",
    ]) {
      expect(kinds).not.toContain(gone);
    }
  }
  expect(readsHeadersWith("post")[HEADER].split(",")).toEqual(
    expect.arrayContaining([...ROUTE_READS, "post"]),
  );
});

test("one's own activities and their calendar show every sport, as before", () => {
  for (const path of ["/me/activities", "/me/activity-calendar?tz=Europe%2FRome"]) {
    expect(said(path)).toEqual(
      expect.arrayContaining(["gym", "skiing", "pool", "paragliding"]),
    );
  }
});

test("a post stays when it is a run or draws something", () => {
  const nothing = { shape: null, word: null, route_title: null, score: null };
  expect(isRoutePost({ activity: "running", ...nothing })).toBe(true);
  // An API of before TASK-190 says no activity: a run.
  expect(isRoutePost({ ...nothing })).toBe(true);
  expect(isRoutePost({ activity: "cycling", ...nothing, shape: "heart" })).toBe(true);
  expect(isRoutePost({ activity: "walking", ...nothing, word: "CIAO" })).toBe(true);
  expect(isRoutePost({ activity: "paddling", ...nothing, score: 80 })).toBe(true);
  // A ride, a walk, a swim that draw nothing.
  expect(isRoutePost({ activity: "cycling", ...nothing })).toBe(false);
  expect(isRoutePost({ activity: "walking" })).toBe(false);
  // Another sport, whatever it says.
  expect(isRoutePost({ activity: "skiing", ...nothing, score: 80 })).toBe(false);
  expect(isRoutePost({ activity: "gym", ...nothing })).toBe(false);
});

test("the posts kept are the same objects, in their order", () => {
  const run = { id: "a", activity: "running" };
  const ride = { id: "b", activity: "cycling" };
  const heart = { id: "c", activity: "cycling", shape: "heart" };
  expect(shownPosts([run, ride, heart])).toEqual([run, heart]);
  expect(shownPosts([run, ride, heart], false)).toEqual([run, ride, heart]);
});

test("the «+» of the Feed posts runs and drawings only", () => {
  const ids = addToFeedEntries({
    record: true,
    filePicker: true,
    health: true,
    sleep: true,
    recipe: true,
  }).map(({ id }) => id);
  expect(ids).toEqual(["record", "done", "file", "health"]);
});

test("the watch offers no other sport", () => {
  for (const { activity, onWatch } of WATCH_SPORTS) {
    if (onWatch) {
      expect(ACTIVITIES as readonly string[]).toContain(activity);
    }
  }
});
