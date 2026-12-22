import example from "@shaperoute/shared-types/fixtures/court-match-request-basketball.json";
import run from "@shaperoute/shared-types/fixtures/indoor-court-match-request.json";
import type {
  CourtMatchRequest,
  IndoorCourtMatchRequest,
} from "@shaperoute/shared-types";

import { setCurrentOwner } from "../account/currentOwner";
import { COURT_MATCHES_ON } from "./courtOn";
import {
  COURT_INDOOR_OUTBOX_FILE,
  forgetCourtIndoorWaiting,
  keepCourtIndoorWaiting,
  loadCourtIndoorOutbox,
  sendCourtIndoorWaiting,
} from "./courtIndoorOut";
import { COURT_OUTBOX_MAX, COURT_RETRY_MS, COURT_WAIT_DAYS } from "./courtOut";
import { INDOOR_OUTBOX_FILE } from "./indoorOutbox";

// The matches of basketball, tennis or padel indoors waiting for the API
// (TASK-552 part D1b-A): the run first, then the match; a 422 drops it, any
// other «no» waits an hour, at most 30 days and 50 matches. All of it behind
// a switch that is off.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const API = "http://api";
const NOW = 1_800_000_000_000;
const DAY_MS = 86_400_000;
const ON = true;
const RUN = run as IndoorCourtMatchRequest;
const MATCH = example as CourtMatchRequest;
const RUN_SAVED = {
  id: "k1",
  activity: "basketball",
  started_at: RUN.started_at,
  duration_s: 4200,
  distance_m: 4200,
};
const MATCH_SAVED = {
  format: null,
  sets: null,
  ...example,
  id: "k1",
  activity: "basketball",
  updated_at: "2026-12-12T10:00:00Z",
};

type Reply = { status: number; body?: unknown } | "offline";

/** The API, faked: each kind of path answers its list of replies in turn. */
function api(replies: { run?: Reply[]; match?: Reply[] }) {
  const calls: string[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.slice(API.length);
    calls.push(`${init?.method ?? "GET"} ${path}`);
    const kind = path.startsWith("/me/indoor-court-matches/") ? "run" : "match";
    const reply = replies[kind]?.shift() ?? "offline";
    if (reply === "offline") {
      throw new TypeError("Network request failed");
    }
    return Response.json(reply.body ?? {}, { status: reply.status });
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

const no = (status: number, code: string) => ({
  status,
  body: { error: { code, message: "No." } },
});

function send(fetchFn: typeof fetch, nowMs: number = NOW, on: boolean = ON) {
  return sendCourtIndoorWaiting(API, "token", { fetchFn }, nowMs, on);
}

function keep(key: string, nowMs: number = NOW) {
  return keepCourtIndoorWaiting({ key, run: RUN, match: MATCH }, nowMs, ON);
}

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
});

test("the switch is off: nothing is kept, nothing is sent", async () => {
  // On since part K (2026-12-17); off is still asked for here.
  expect(COURT_MATCHES_ON).toBe(true);
  expect(
    keepCourtIndoorWaiting({ key: "k1", run: RUN, match: MATCH }, Date.now(), false),
  ).toBe("off");
  expect(loadCourtIndoorOutbox()).toEqual([]);
  keep("k1");
  const { calls, fetchFn } = api({});
  expect(
    await sendCourtIndoorWaiting(API, "token", { fetchFn }, Date.now(), false),
  ).toBe("nothing");
  expect(calls).toEqual([]);
  expect(loadCourtIndoorOutbox()).toHaveLength(1);
});

test("its own file of the account, not football's", () => {
  expect(COURT_INDOOR_OUTBOX_FILE).not.toBe(INDOOR_OUTBOX_FILE);
  keep("k1");
  setCurrentOwner(8);
  expect(loadCourtIndoorOutbox()).toEqual([]);
  setCurrentOwner(7);
  expect(loadCourtIndoorOutbox().map((item) => item.key)).toEqual(["k1"]);
});

test("the run first, then the match; then it leaves", async () => {
  keep("k1");
  expect(keep("k1")).toBe("kept");
  expect(loadCourtIndoorOutbox()).toHaveLength(1);
  const { calls, fetchFn } = api({
    run: [{ status: 201, body: RUN_SAVED }],
    match: [{ status: 201, body: MATCH_SAVED }],
  });
  expect(await send(fetchFn)).toBe("sent");
  expect(calls).toEqual([
    "PUT /me/indoor-court-matches/k1",
    "PUT /me/court-matches/k1",
  ]);
  expect(loadCourtIndoorOutbox()).toEqual([]);
});

test("without a network both wait; the run is not sent twice", async () => {
  keep("k1");
  const offline = api({});
  expect(await send(offline.fetchFn)).toBe("nothing");
  expect(loadCourtIndoorOutbox()).toHaveLength(1);
  const half = api({ run: [{ status: 201, body: RUN_SAVED }] });
  expect(await send(half.fetchFn)).toBe("sent");
  expect(loadCourtIndoorOutbox()[0].runSent).toBe(true);
  const rest = api({ match: [{ status: 201, body: MATCH_SAVED }] });
  await send(rest.fetchFn);
  expect(rest.calls).toEqual(["PUT /me/court-matches/k1"]);
  expect(loadCourtIndoorOutbox()).toEqual([]);
});

test("a 404 waits an hour, never in a loop", async () => {
  keep("k1");
  const missing = api({ run: [no(404, "http_error")] });
  expect(await send(missing.fetchFn)).toBe("nothing");
  expect(loadCourtIndoorOutbox()[0].triedMs).toBe(NOW);
  const soon = api({});
  await send(soon.fetchFn, NOW + COURT_RETRY_MS - 1);
  expect(soon.calls).toEqual([]);
  const later = api({
    run: [{ status: 201, body: RUN_SAVED }],
    match: [no(404, "http_error")],
  });
  await send(later.fetchFn, NOW + COURT_RETRY_MS);
  expect(later.calls).toHaveLength(2);
  expect(loadCourtIndoorOutbox()[0]).toMatchObject({
    runSent: true,
    triedMs: NOW + COURT_RETRY_MS,
  });
});

test("a 422 drops it, for the run or for the match", async () => {
  keep("k1");
  keep("k2");
  const { fetchFn } = api({
    run: [no(422, "invalid_request"), { status: 201, body: RUN_SAVED }],
    match: [no(422, "invalid_request")],
  });
  await send(fetchFn);
  expect(loadCourtIndoorOutbox()).toEqual([]);
});

test("a session over stops the round", async () => {
  keep("k1");
  const { fetchFn } = api({ run: [no(401, "session_expired")] });
  expect(await send(fetchFn)).toBe("session_ended");
  expect(loadCourtIndoorOutbox()).toHaveLength(1);
});

test("at most 30 days, at most 50 matches, «Discard» forgets", async () => {
  keep("old", NOW - COURT_WAIT_DAYS * DAY_MS - 1);
  const { calls, fetchFn } = api({});
  await send(fetchFn);
  expect(calls).toEqual([]);
  expect(loadCourtIndoorOutbox()).toEqual([]);
  for (let i = 0; i < COURT_OUTBOX_MAX + 2; i += 1) {
    keep(`k${i}`, NOW + i);
  }
  const keys = loadCourtIndoorOutbox().map((item) => item.key);
  expect(keys).toHaveLength(COURT_OUTBOX_MAX);
  expect(keys[0]).toBe("k2");
  forgetCourtIndoorWaiting("k2");
  expect(loadCourtIndoorOutbox().map((item) => item.key)[0]).toBe("k3");
});
