/**
 * The outings of a group that repeat (TASK-610 part B2, ADR-0473): the
 * series read without trusting the answer, its four addresses, «Every
 * Tuesday · 19:00» in the phone's time, who may repeat, the two limits.
 */
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import series from "@shaperoute/shared-types/fixtures/group-run-series.json";
import type { GroupOuting, GroupRunSeries } from "@shaperoute/shared-types";

import { isGroupRun } from "./groupRunsApi";
import {
  changeGroupRunSeries,
  createGroupRunSeries,
  fetchGroupRunSeries,
  isGroupRunSeries,
  mayRepeat,
  phoneTimeZone,
  repeatLine,
  rhythmOf,
  seriesLimit,
  stopGroupRunSeries,
} from "./groupSeries";

const mockOn = { value: true };
jest.mock("./groupSeriesOn", () => ({
  get GROUP_SERIES_ON() {
    return mockOn.value;
  },
}));

afterEach(() => {
  mockOn.value = true;
});

const SERIES = series as GroupRunSeries;
// Tuesday 29 December 2026 at 19:00 on the phone's clock.
const TUESDAY = new Date(2026, 11, 29, 19, 0).toISOString();
const DATE = {
  starts_at: TUESDAY,
  series_id: SERIES.id,
  series_every_weeks: 1,
} as const;

function answering(status: number, body: unknown) {
  return jest.fn(async (_url: string, _init?: RequestInit) =>
    status === 204 ? new Response(null, { status }) : Response.json(body, { status }),
  );
}

test("the series as the API answers it, and nothing else", () => {
  expect(isGroupRunSeries(series)).toBe(true);
  expect(isGroupRunSeries({ ...series, every_weeks: 3 })).toBe(false);
  expect(isGroupRunSeries({ ...series, weekday: 0 })).toBe(false);
  expect(isGroupRunSeries({ ...series, local_time: "7 pm" })).toBe(false);
  expect(isGroupRunSeries({ ...series, may_stop: undefined })).toBe(false);
  expect(isGroupRunSeries(null)).toBe(false);
});

test("an outing is read with its series, and from an API of before without", () => {
  expect(isGroupRun({ ...outing, series_id: SERIES.id, series_n: 0 })).toBe(true);
  const { series_id, series_n, series_every_weeks, ...before } = outing;
  expect([series_id, series_n, series_every_weeks]).toEqual([null, null, null]);
  expect(isGroupRun(before)).toBe(true);
  expect(isGroupRun({ ...outing, series_n: "0" })).toBe(false);
});

test("the four addresses of a series", async () => {
  const created = answering(201, { series, group_run: outing });
  const asked = {
    outing: {
      group_id: SERIES.group_id,
      activity: "hiking",
      meeting_point: [46.07, 11.12] as [number, number],
      destination: "A hut",
      title: SERIES.title,
      starts_at: TUESDAY,
      visibility: "group" as const,
    },
    every_weeks: 1 as const,
    time_zone: "Europe/Rome",
  };
  const made = await createGroupRunSeries("http://api", "token", asked, {
    fetchFn: created as unknown as typeof fetch,
    key: null,
  });
  expect(made.kind === "ok" && made.value.group_run.id).toBe(outing.id);
  expect(created.mock.calls[0][0]).toBe("http://api/group-run-series");
  expect(JSON.parse(String(created.mock.calls[0][1]?.body))).toEqual(asked);

  const read = answering(200, series);
  const options = { fetchFn: read as unknown as typeof fetch, key: null };
  expect(
    (await fetchGroupRunSeries("http://api", "token", SERIES.id, options)).kind,
  ).toBe("ok");
  expect(read.mock.calls[0][0]).toBe(`http://api/group-run-series/${SERIES.id}`);
  await changeGroupRunSeries(
    "http://api",
    "token",
    SERIES.id,
    {
      from_group_run_id: outing.id,
      title: "Later",
      starts_at: TUESDAY,
      meeting_note: null,
      description: null,
      time_zone: "Europe/Rome",
    },
    options,
  );
  expect(read.mock.calls[1][1]?.method).toBe("PUT");

  const stopped = answering(204, null);
  const stop = { fetchFn: stopped as unknown as typeof fetch, key: null };
  expect(
    (await stopGroupRunSeries("http://api", "token", SERIES.id, null, stop)).kind,
  ).toBe("ok");
  await stopGroupRunSeries("http://api", "token", SERIES.id, outing.id, stop);
  expect(stopped.mock.calls.map(([url, init]) => `${init?.method} ${url}`)).toEqual([
    `DELETE http://api/group-run-series/${SERIES.id}`,
    `DELETE http://api/group-run-series/${SERIES.id}?from_group_run_id=${outing.id}`,
  ]);
});

test("a series that is not there is no answer the app keeps", async () => {
  const gone = answering(404, {
    error: { code: "http_error", message: "No repeating outing with this id." },
  });
  const outcome = await fetchGroupRunSeries("http://api", "token", SERIES.id, {
    fetchFn: gone as unknown as typeof fetch,
    key: null,
  });
  expect(outcome.kind).toBe("api_error");
});

test("«Every Tuesday · 7:00 PM», or every other one, in the phone's time", () => {
  expect(repeatLine(DATE)).toBe("Every Tuesday · 7:00 PM");
  expect(repeatLine({ ...DATE, series_every_weeks: 2 })).toBe(
    "Every other Tuesday · 7:00 PM",
  );
});

test("a date moved alone keeps the rule's day on a phone in the series' zone", () => {
  // Moved to the Wednesday at 20:00: the rule still says Tuesday at 19:00.
  const moved = { ...DATE, starts_at: new Date(2026, 11, 30, 20, 0).toISOString() };
  const here = { weekday: 2, local_time: "19:00", time_zone: phoneTimeZone() };
  expect(repeatLine(moved, here)).toBe("Every Tuesday · 7:00 PM");
  // Elsewhere the phone's own clock is the only one known: the date's.
  expect(repeatLine(moved, { ...here, time_zone: "Not/Here" })).toBe(
    "Every Wednesday · 8:00 PM",
  );
});

test("no line for an outing alone, an unknown rhythm or a date that is none", () => {
  const alone: Pick<GroupOuting, "starts_at" | "series_id" | "series_every_weeks"> = {
    starts_at: TUESDAY,
  };
  expect(repeatLine(alone)).toBeNull();
  expect(repeatLine({ ...DATE, series_id: null })).toBeNull();
  expect(repeatLine({ ...DATE, series_every_weeks: null })).toBeNull();
  expect(repeatLine({ ...DATE, starts_at: "never" })).toBeNull();
});

test("a date over or cancelled says nothing about the next ones", () => {
  expect(repeatLine({ ...DATE, status: "upcoming" })).not.toBeNull();
  expect(repeatLine({ ...DATE, status: "started" })).not.toBeNull();
  expect(repeatLine({ ...DATE, status: "over" })).toBeNull();
  expect(repeatLine({ ...DATE, status: "cancelled" })).toBeNull();
});

test("with the switch off nothing repeats and nobody may repeat", () => {
  mockOn.value = false;
  expect(rhythmOf(DATE)).toBeNull();
  expect(repeatLine(DATE)).toBeNull();
  expect(mayRepeat({ me: "admin" })).toBe(false);
});

test("only the admin and the co-admins repeat an outing", () => {
  expect(mayRepeat({ me: "admin" })).toBe(true);
  expect(mayRepeat({ me: "coadmin" })).toBe(true);
  expect(mayRepeat({ me: "member" })).toBe(false);
  expect(mayRepeat({})).toBe(false);
  expect(mayRepeat(null)).toBe(false);
});

test("the API's two limits are said in the app's language, nothing else", () => {
  expect(seriesLimit("You can have 3 repeating outings at most.")).toBe(
    "You can have 3 repeating outings at most.",
  );
  expect(seriesLimit("A group can have 5 repeating outings at most.")).toBe(
    "A group can have 5 repeating outings at most.",
  );
  expect(seriesLimit("The title is too long.")).toBeNull();
});

test("the phone's time zone has a name", () => {
  expect(phoneTimeZone()).not.toBe("");
});
