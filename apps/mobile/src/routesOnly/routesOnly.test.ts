import { ACTIVITIES } from "@shaperoute/shared-types";

import outings from "@shaperoute/shared-types/fixtures/group-outings.json";

import { reads, readsHeaders, readsHeadersWith } from "../api/reads";
import { addToFeedEntries } from "../feed/addToFeedEntries";
import { shownOutings } from "../groupRuns/groupRunsApi";
import { sportOfActivity } from "../groupRuns/recordDoor";
import { isOffered } from "../health/workoutRoutes";
import { profileDetail } from "../profile/UserProfilePage";
import {
  activityOffered,
  ALL_SPORTS,
  canChoose,
  mayGoWithoutRoute,
  runActivityOf,
  SPORTS,
} from "../settings/sport";
import { modeOf } from "../trainingmode/trainingMode";
import { WATCH_SPORTS } from "../watch/watchSports";
import {
  drawsRoute,
  isRoutePost,
  KEPT_ACTIVITIES,
  mayBePosted,
  PAGES_READ_ON,
  readOn,
  showsInFeed,
  shownPosts,
} from "./routePosts";

// MuW for routes only, as the public app is (the user's choice of
// 2026-12-27).
jest.mock("./routesOnly", () => ({ ROUTES_ONLY: true }));

const HEADER = "X-MuW-Reads";
const said = (path?: string) => readsHeaders(path)[HEADER].split(",");

test("the public app is for routes only", () => {
  const real = jest.requireActual<typeof import("./routesOnly")>("./routesOnly");
  expect(real.ROUTES_ONLY).toBe(true);
});

test("the sports offered are a walk, a run, a bike ride and a paddle", () => {
  const offered = SPORTS.filter(({ ready }) => ready).map(({ id }) => id);
  expect(offered).toEqual(["walk", "run", "bike", "paddle"]);
  // The same four where a post says what it was and where one is searched.
  expect(ACTIVITIES.filter((activity) => activityOffered(activity))).toEqual(
    ACTIVITIES.filter((activity) => KEPT_ACTIVITIES.includes(activity)),
  );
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
  for (const gone of ["gym", "ski", "yoga", "stretch", "tennis", "hike", "swim"]) {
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
    // A chat shows the posts somebody chose to send, whatever they are.
    expect.arrayContaining([...reads(), "post"]),
  );
});

test("one's own things, and one post or outing opened by itself, are asked whole", () => {
  for (const path of [
    "/me/activities",
    "/me/activity-calendar?tz=Europe%2FRome",
    // Which of them are public: a public one never looks private.
    "/me/drawings",
    // From a push, a link or the bell.
    "/drawings/3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44",
    "/group-runs/3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44",
    // Where one's own outings of another sport are found and called off.
    "/groups/3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44/outings",
    "/users/3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44/group-runs?outings=true",
  ]) {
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
  // Posts without a run say no activity either: their source tells them.
  for (const source of ["photos", "sleep", "plan", "routine", "recipe", "prevention"]) {
    expect(isRoutePost({ source, ...nothing })).toBe(false);
  }
  expect(isRoutePost({ source: "file", activity: "running", ...nothing })).toBe(true);
});

test("only what the Feed would show is offered for it", () => {
  const plain = { shape: null, word: null, title: null, score: null };
  expect(mayBePosted({ activity: "running", ...plain })).toBe(true);
  expect(mayBePosted({ activity: "cycling", ...plain })).toBe(false);
  expect(mayBePosted({ activity: "cycling", ...plain, shape: "heart" })).toBe(true);
  expect(mayBePosted({ activity: "gym", ...plain })).toBe(false);
  expect(mayBePosted({ activity: "gym", ...plain }, false)).toBe(true);
});

test("what is recorded without a route shows only as a run", () => {
  expect(showsInFeed("running", false)).toBe(true);
  for (const activity of ["cycling", "walking", "paddling", "skiing"]) {
    expect(showsInFeed(activity, false)).toBe(false);
    expect(showsInFeed(activity, false, false)).toBe(true);
  }
  expect(showsInFeed("cycling", true)).toBe(true);
  expect(showsInFeed("skiing", true)).toBe(false);
  expect(drawsRoute({ score: 0 })).toBe(true);
  expect(drawsRoute({ activity: "cycling" })).toBe(false);
});

test("an outing of another sport is listed only while one goes to it", () => {
  const one = { ...outings.upcoming[0], i_am_going: false };
  const list = {
    upcoming: [
      { ...one, id: "run", activity: "running" },
      { ...one, id: "tennis", activity: "tennis" },
      { ...one, id: "my tennis", activity: "tennis", i_am_going: true },
    ],
    past: [
      { ...one, id: "old run", activity: "running" },
      { ...one, id: "old tennis", activity: "tennis", i_am_going: true },
    ],
  } as unknown as Parameters<typeof shownOutings>[0];
  const ids = (shown: ReturnType<typeof shownOutings>) => [
    shown.upcoming.map(({ id }) => id),
    shown.past.map(({ id }) => id),
  ];
  expect(ids(shownOutings(list))).toEqual([["run", "my tennis"], ["old run"]]);
  expect(ids(shownOutings(list, false))).toEqual([
    ["run", "tennis", "my tennis"],
    ["old run", "old tennis"],
  ]);
});

test("Apple Health offers the four sports, and nothing it does not name", () => {
  expect(isOffered({ sport: "walking" })).toBe(true);
  expect(isOffered({ sport: "hiking" })).toBe(false);
  // A day of skiing comes without a sport: never as a run.
  expect(isOffered({ sport: null })).toBe(false);
  expect(isOffered({ sport: null }, false)).toBe(true);
});

test("a profile does not count the posts it does not show", () => {
  const profile = { drawings: 12, followers: 3, following: 5 };
  expect(profileDetail(profile)).toBe("3 followers · 5 following");
  expect(profileDetail(profile, false)).toBe("12 drawings · 3 followers · 5 following");
});

/** A list of `pages`, each with its posts' activities; the asks, in order. */
function listOf(...pages: string[][]) {
  const asked: (string | null)[] = [];
  const read = (first: string | null) =>
    readOn(
      async (cursor) => {
        asked.push(cursor);
        const n = cursor === null ? 0 : Number(cursor);
        return {
          kind: "ok",
          posts: pages[n].map((activity) => ({ activity })),
          next: n + 1 < pages.length ? String(n + 1) : null,
        };
      },
      first,
      (outcome) => outcome,
      (outcome, posts) => ({ ...outcome, posts }),
    );
  return { read, asked };
}

test("a page left empty is followed by the next, until there is something", async () => {
  const { read, asked } = listOf(["cycling"], ["walking"], ["cycling", "running"], []);
  await expect(read(null)).resolves.toMatchObject({
    posts: [{ activity: "running" }],
    next: "3",
  });
  expect(asked).toEqual([null, "1", "2"]);
});

test("the end of a list is its end, and it is not read for ever", async () => {
  const short = listOf(["cycling"], ["walking"]);
  await expect(short.read(null)).resolves.toMatchObject({ posts: [], next: null });
  const long = listOf(...Array.from({ length: 20 }, () => ["cycling"]));
  // It stops with a way on: «Show more» is still there.
  await expect(long.read(null)).resolves.toMatchObject({ posts: [], next: "5" });
  expect(long.asked).toHaveLength(PAGES_READ_ON);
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
      expect(KEPT_ACTIVITIES).toContain(activity);
    }
  }
});
