import fixture from "@shaperoute/shared-types/fixtures/reads.json";
import { RUN_ACTIVITIES } from "@shaperoute/shared-types";

import {
  OLD_APP_ACTIVITIES,
  READS,
  READS_HEADER,
  reads,
  readsHeaders,
  readsHeadersWith,
  SAYS,
  says,
} from "./reads";
import { GOLF_ON } from "../golf/golfOn";

// The same JSON is read by the API's tests/test_reads.py (TASK-387).

// With the sleep on everywhere (TASK-467 part C) and the court matches
// (TASK-552 part K) the kinds end with `sleep,indoor_court`, as `this_app`
// of the JSON does; readsSleep.test.ts tells the
// switch.

test("the header and the activities of before are the API's", () => {
  expect(READS_HEADER).toBe(fixture.header);
  expect(OLD_APP_ACTIVITIES).toEqual(fixture.old_app_activities);
});

test("this app says every activity it can save, and only values the API knows", () => {
  // With the court matches on (TASK-552 part K): `this_app` ends with
  // `indoor_court`, `court_badges` comes after `photo_urls`.
  expect(readsHeaders()).toEqual({
    "X-MuW-Reads": `${fixture.this_app},photo_urls,court_badges,court_heat`,
  });
  expect([...OLD_APP_ACTIVITIES, ...READS]).toEqual([
    ...RUN_ACTIVITIES,
    "trackless",
    "pool",
    "indoor",
    "photos",
    "plans",
    "routines",
    "prevention",
  ]);
  for (const kind of READS) {
    expect(fixture.kinds).toContain(kind);
  }
});

test("a post without a track is said, now that its screens show one (TASK-385 B0)", () => {
  expect(READS).toContain("trackless");
  expect(READS).toContain("gym");
});

test("a post of photos only is said, now that the app shows one (TASK-312 C2)", () => {
  expect(READS).toContain("photos");
});

test("a gym plan posted is said, now that the Feed shows one (TASK-485 B)", () => {
  expect(READS).toContain("plans");
});

test("a stretching routine posted is said, now that the Feed shows one (TASK-466 EB)", () => {
  expect(READS).toContain("routines");
});

test("the post of a night is said, now that the sleep is on (TASK-467 C)", () => {
  expect(reads()).toEqual([...READS, "sleep", "indoor_court"]);
  expect(fixture.kinds).toContain("sleep");
  expect(fixture.kinds).toContain("indoor_court");
});

test("a swim in a pool is said, now that the app records one (TASK-400 B)", () => {
  expect(READS).toContain("swimming");
  expect(READS).toContain("pool");
});

test("the pictures of people as addresses are said, now that every screen reads them (TASK-556 D2)", () => {
  expect(readsHeaders()["X-MuW-Reads"].split(",")).toContain("photo_urls");
  expect(readsHeadersWith("post")["X-MuW-Reads"].split(",")).toEqual(
    expect.arrayContaining(["photo_urls", "post"]),
  );
  // Not a kind of post: the API's list of kinds does not have it.
  expect(READS).not.toContain("photo_urls");
  expect(fixture.kinds).not.toContain("photo_urls");
});

test("the badges of a court are said only while their sports are on (TASK-552 G4)", () => {
  // On since part K (2026-12-17).
  expect(readsHeaders()["X-MuW-Reads"].split(",")).toContain("court_badges");
  expect(says()).toEqual([...SAYS, "court_badges", "court_heat"]);
  expect(says(false)).toEqual(["photo_urls"]);
  expect(says(true)).toEqual(["photo_urls", "court_badges", "court_heat"]);
  // Not a kind of post: the API's list of kinds does not have it.
  expect(READS).not.toContain("court_badges");
  expect(fixture.kinds).not.toContain("court_badges");
});

test("the badges of golf are said only while golf is on (TASK-552 G5)", () => {
  // Off, as in every build until golf is switched on: not said.
  expect(GOLF_ON).toBe(false);
  expect(readsHeaders()["X-MuW-Reads"].split(",")).not.toContain("golf_badges");
  expect(says(false, false)).toEqual(["photo_urls"]);
  expect(says(false, true)).toEqual(["photo_urls", "golf_badges"]);
  expect(says(true, true)).toEqual([
    "photo_urls",
    "court_badges",
    "golf_badges",
    "court_heat",
  ]);
  expect(READS).not.toContain("golf_badges");
  expect(fixture.kinds).not.toContain("golf_badges");
});
