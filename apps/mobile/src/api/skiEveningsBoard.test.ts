import notes from "@shaperoute/shared-types/fixtures/ski-day-notes.json";
import board from "@shaperoute/shared-types/fixtures/ski-evenings-board.json";

import { answers, apiError } from "../account/testing";
import {
  fetchSkiEveningsBoard,
  isSkiDayNotes,
  isSkiEveningsBoard,
  notesSentOf,
  shareSkiNotes,
  unshareSkiNotes,
} from "./skiEveningsBoard";
import { UNKNOWN_DAY } from "./skiDays";

// A day's rating and après-ski, shared, and the evenings' leaderboard
// (TASK-549 part G, ADR-0433): the same JSON as the API's
// test_ski_day_notes.py.

const API = "http://api";
const KEY = "a1b2c3d4e5f60718";
const replies = (...list: Parameters<typeof answers>): jest.Mock => answers(...list);

test("the examples are the bodies", () => {
  expect(isSkiDayNotes(notes)).toBe(true);
  expect(isSkiDayNotes({ rating: null, apres: false })).toBe(true);
  expect(isSkiEveningsBoard(board)).toBe(true);
});

test("a body the phone cannot read is not one", () => {
  expect(isSkiDayNotes({ rating: 6, apres: true })).toBe(false);
  expect(isSkiDayNotes({ rating: 4, apres: "yes" })).toBe(false);
  expect(isSkiDayNotes(null)).toBe(false);
  const [first] = board.rows;
  expect(isSkiEveningsBoard({ ...board, rows: [{ ...first, rank: 0 }] })).toBe(false);
  expect(
    isSkiEveningsBoard({ ...board, rows: [{ ...first, average_rating: 6 }] }),
  ).toBe(false);
  expect(isSkiEveningsBoard({ ...board, rows: [{ ...first, user: null }] })).toBe(
    false,
  );
  expect(isSkiEveningsBoard({ from: "2026-11-01" })).toBe(false);
});

test("sharing writes the two notes whole, with the token; DELETE forgets them", async () => {
  const fetchFn = replies({ status: 200, body: notes }, { status: 204 });
  const shared = await shareSkiNotes(API, "tok", KEY, notes, { fetchFn });
  expect(shared).toEqual({ kind: "ok", value: notes });
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(`${API}/me/activities/${KEY}/ski-notes`);
  expect(init.method).toBe("PUT");
  expect(JSON.parse(String(init.body))).toEqual({ rating: 4, apres: true });
  expect(new Headers(init.headers).get("Authorization")).toBe("Bearer tok");
  const gone = await unshareSkiNotes(API, "tok", KEY, { fetchFn });
  expect(gone).toEqual({ kind: "ok", value: null });
  const [goneUrl, goneInit] = fetchFn.mock.calls[1] as [string, RequestInit];
  expect(goneUrl).toBe(`${API}/me/activities/${KEY}/ski-notes`);
  expect(goneInit.method).toBe("DELETE");
});

test("a day not on the API yet is tried later; one not of skiing never again", async () => {
  const ask = (status: number, body: unknown) =>
    shareSkiNotes(API, "tok", KEY, notes, { fetchFn: replies({ status, body }) });
  expect(notesSentOf(await ask(200, notes))).toBe("sent");
  expect(notesSentOf(await ask(404, apiError("http_error", UNKNOWN_DAY)))).toBe(
    "later",
  );
  expect(
    notesSentOf(await ask(422, apiError("http_error", "Only a day of skiing…"))),
  ).toBe("refused");
  expect(notesSentOf(await ask(422, apiError("invalid_request")))).toBe("refused");
  expect(notesSentOf(await ask(503, apiError("unavailable")))).toBe("later");
  const offline = await unshareSkiNotes(API, "tok", KEY, {
    fetchFn: replies(new Error("offline")),
  });
  expect(notesSentOf(offline)).toBe("later");
});

test("the evenings' board is asked for the season's days", async () => {
  const fetchFn = replies({ status: 200, body: board });
  const outcome = await fetchSkiEveningsBoard(API, "tok", "2026-11-01", "2027-04-30", {
    fetchFn,
  });
  expect(outcome).toEqual({ kind: "ok", value: board });
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(`${API}/me/ski-evenings-board?from=2026-11-01&to=2027-04-30`);
  expect(init.method).toBe("GET");
});

test("an API without the route yet has not refused the notes (TASK-705)", async () => {
  const ask = (status: number, message: string) =>
    shareSkiNotes(API, "tok", KEY, notes, {
      fetchFn: replies({ status, body: apiError("http_error", message) }),
    });
  expect(notesSentOf(await ask(404, "Not Found"))).toBe("later");
  expect(notesSentOf(await ask(422, "Only a day of skiing…"))).toBe("refused");
  const gone = await unshareSkiNotes(API, "tok", KEY, {
    fetchFn: replies({
      status: 405,
      body: apiError("http_error", "Method Not Allowed"),
    }),
  });
  expect(notesSentOf(gone)).toBe("later");
});
