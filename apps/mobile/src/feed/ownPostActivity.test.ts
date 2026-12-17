import { answers } from "../account/testing";
import type { Activity } from "../api/activities";
import { findOwnActivity, MOST_PAGES } from "./ownPostActivity";

// The activity of one's own post in the Feed (TASK-621 part A): found in
// «My activities» by the moment its run started.

const URL = "http://api";

function run(id: string, startedAt: string): Activity {
  return {
    id,
    started_at: startedAt,
    place: null,
    shape: null,
    word: null,
    style: null,
    title: null,
    distance_m: 1000,
    duration_s: 600,
    score: null,
    fidelity: null,
    route_preview: null,
    track_preview: [],
  };
}

function page(activities: Activity[], next: string | null) {
  return { status: 200, body: { activities, next, total: 99 } };
}

test("the same moment written another way is the same run", async () => {
  const fetchFn: jest.Mock = answers(
    page([run("a", "2026-12-06T08:00:00+01:00")], null),
  );
  const found = await findOwnActivity(URL, "t", "2026-12-06T07:00:00Z", { fetchFn });
  expect(found).toEqual({
    kind: "found",
    activity: expect.objectContaining({ id: "a" }),
  });
});

test("the next page is read while the runs are still newer than the post", async () => {
  const fetchFn: jest.Mock = answers(
    page([run("new", "2026-12-10T07:00:00Z")], "c1"),
    page([run("it", "2026-12-06T07:00:00Z"), run("old", "2026-12-01T07:00:00Z")], "c2"),
  );
  const found = await findOwnActivity(URL, "t", "2026-12-06T07:00:00Z", { fetchFn });
  expect(found.kind).toBe("found");
  expect(fetchFn.mock.calls.map(([url]) => url)).toEqual([
    `${URL}/me/activities?limit=50`,
    `${URL}/me/activities?cursor=c1&limit=50`,
  ]);
});

test("it stops after MOST_PAGES", async () => {
  const pages = Array.from({ length: MOST_PAGES + 2 }, (_, i) =>
    page([run(`r${i}`, "2026-12-10T07:00:00Z")], `c${i}`),
  );
  const fetchFn: jest.Mock = answers(...pages);
  const found = await findOwnActivity(URL, "t", "2026-01-01T07:00:00Z", { fetchFn });
  expect(found).toEqual({ kind: "missing" });
  expect(fetchFn).toHaveBeenCalledTimes(MOST_PAGES);
});

test("a page that does not come says so", async () => {
  const fetchFn: jest.Mock = answers(new Error("offline"));
  const found = await findOwnActivity(URL, "t", "2026-12-06T07:00:00Z", { fetchFn });
  expect(found.kind).toBe("failed");
});

test("no run of that moment is «missing»", async () => {
  const fetchFn: jest.Mock = answers(
    page([run("other", "2026-12-05T07:00:00Z")], "c1"),
  );
  const found = await findOwnActivity(URL, "t", "2026-12-06T07:00:00Z", { fetchFn });
  expect(found).toEqual({ kind: "missing" });
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("two runs of the same moment are «missing», never a guess", async () => {
  const fetchFn: jest.Mock = answers(
    page(
      [run("one", "2026-12-06T07:00:00Z"), run("two", "2026-12-06T07:00:00Z")],
      null,
    ),
  );
  const found = await findOwnActivity(URL, "t", "2026-12-06T07:00:00Z", { fetchFn });
  expect(found).toEqual({ kind: "missing" });
});

test("a second run of the moment on the next page is seen too", async () => {
  const fetchFn: jest.Mock = answers(
    page([run("one", "2026-12-06T07:00:00Z")], "c1"),
    page(
      [run("two", "2026-12-06T07:00:00Z"), run("old", "2026-12-01T07:00:00Z")],
      "c2",
    ),
  );
  const found = await findOwnActivity(URL, "t", "2026-12-06T07:00:00Z", { fetchFn });
  expect(found).toEqual({ kind: "missing" });
  expect(fetchFn).toHaveBeenCalledTimes(2);
});
