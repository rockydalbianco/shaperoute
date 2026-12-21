import type { AccountOutcome } from "../api/accounts";
import type { ActivitiesPage, Activity } from "../api/activities";
import { doneItemOf, readDone } from "./calendarData";

// TASK-635 (ADR-0482): the activities done, from the route «My activities»
// reads already.

function activity(
  id: string,
  startedAt: string,
  more: Partial<Activity> = {},
): Activity {
  return {
    id,
    started_at: startedAt,
    distance_m: 10_000,
    duration_s: 3600,
    activity: "run",
    ...more,
  } as Activity;
}

function pages(all: Activity[][]) {
  const asked: (string | null)[] = [];
  const page = async (
    cursor: string | null,
  ): Promise<AccountOutcome<ActivitiesPage>> => {
    asked.push(cursor);
    const index = cursor === null ? 0 : Number(cursor);
    return {
      kind: "ok",
      value: {
        activities: all[index] ?? [],
        next: index + 1 < all.length ? String(index + 1) : null,
        total: all.flat().length,
      },
    } as AccountOutcome<ActivitiesPage>;
  };
  return { page, asked };
}

const ASK = { baseUrl: "http://api", token: "t", units: "km" as const };
const SINCE = Date.parse("2026-12-21T08:00:00Z");

test("an activity is its sport and its distance", () => {
  const item = doneItemOf(activity("a", "2026-12-22T07:00:00Z"), "km");
  expect(item).toMatchObject({
    id: "a",
    startedMs: Date.parse("2026-12-22T07:00:00Z"),
    durationS: 3600,
  });
  expect(item?.title).not.toBe("");
  expect(item?.notes).toContain("km");
});

test("an activity that went nowhere has no distance", () => {
  const item = doneItemOf(
    activity("g", "2026-12-22T07:00:00Z", {
      distance_m: 0,
      activity: "gym",
    } as Partial<Activity>),
    "km",
  );
  expect(item?.notes).toBe("");
});

test("a start that cannot be read is left out", () => {
  expect(doneItemOf(activity("x", "soon"), "km")).toBeNull();
});

test("without the history the reading stops at the page that reaches back", async () => {
  const { page, asked } = pages([
    [activity("new", "2026-12-22T07:00:00Z"), activity("old", "2026-12-01T07:00:00Z")],
    [activity("older", "2026-11-01T07:00:00Z")],
  ]);
  const items = await readDone({ ...ASK, sinceMs: SINCE, history: false, page });
  expect(items?.map((one) => one.id)).toEqual(["new", "old"]);
  expect(asked).toEqual([null]);
});

test("with the history every page is read", async () => {
  const { page, asked } = pages([
    [activity("new", "2026-12-22T07:00:00Z"), activity("old", "2026-12-01T07:00:00Z")],
    [activity("older", "2026-11-01T07:00:00Z")],
  ]);
  const items = await readDone({ ...ASK, sinceMs: SINCE, history: true, page });
  expect(items?.map((one) => one.id)).toEqual(["new", "old", "older"]);
  expect(asked).toEqual([null, "1"]);
});

test("no more pages than the most", async () => {
  const { page, asked } = pages([
    [activity("a", "2026-12-22T07:00:00Z")],
    [activity("b", "2026-12-22T06:00:00Z")],
    [activity("c", "2026-12-22T05:00:00Z")],
  ]);
  await readDone({ ...ASK, sinceMs: SINCE, history: true, page, maxPages: 2 });
  expect(asked).toHaveLength(2);
});

test("a page that did not come gives no list at all", async () => {
  const page = async (): Promise<AccountOutcome<ActivitiesPage>> => ({
    kind: "unreachable",
    url: "http://api",
  });
  expect(await readDone({ ...ASK, sinceMs: SINCE, history: true, page })).toBeNull();
});
