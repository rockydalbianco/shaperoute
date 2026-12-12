import request from "@shaperoute/shared-types/fixtures/activity-request.json";
import example from "@shaperoute/shared-types/fixtures/court-match-request-basketball.json";
import type { CourtMatchRequest } from "@shaperoute/shared-types";

import { setCurrentOwner } from "../account/currentOwner";
import { forgetPhoneDataOf } from "../account/phoneOwners";
import { answers as answered, apiError } from "../account/testing";
import { keepWaiting, type Waiting } from "../activities/outbox";
import type { ActivityRequest } from "../api/activities";
import { basketTap, basketWhistle, newBasket } from "./basketState";
import { COURT_MATCHES_ON } from "./courtOn";
import {
  COURT_OUTBOX_MAX,
  COURT_RETRY_MS,
  COURT_WAIT_DAYS,
  forgetCourtMatchesOf,
  forgetCourtMatchFor,
  keepCourtMatchFor,
  keepCourtMatchOfRun,
  loadCourtOutbox,
  sendWaitingCourtMatches,
} from "./courtOut";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";

const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);
// The court match of a run just saved (TASK-552 part D2a): kept on the
// phone, sent once the API has the run, as football's (matchOut.ts); it
// waits for an API that has no court matches yet, without asking in a loop
// and without growing for ever. All of it behind a switch that is off.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const API = "http://api";
const OWNER = 7;
const NOW = 1_800_000_000_000;
const DAY_MS = 86_400_000;
const MIN = 60_000;
const body = example as CourtMatchRequest;
const saved = {
  format: null,
  sets: null,
  ...example,
  id: "a",
  activity: "basketball",
  updated_at: "2026-12-12T10:00:00Z",
};
const ON = true;

beforeEach(() => {
  written.clear();
  setCurrentOwner(OWNER);
});

function keys(): string[] {
  return loadCourtOutbox().map((item) => `${item.owner}:${item.key}`);
}

function send(fetchFn: jest.Mock, nowMs: number = NOW, on: boolean = ON) {
  return sendWaitingCourtMatches(API, "token", OWNER, { fetchFn }, nowMs, on);
}

test("the switch is off", () => {
  expect(COURT_MATCHES_ON).toBe(false);
});

test("off, nothing is kept at «Save» and nothing is sent", async () => {
  const under = basketWhistle(newBasket(NOW), NOW + MIN);
  saveCourtMatch(under);
  const track = [{ time_ms: NOW }, { time_ms: NOW + 40 * MIN }];
  // As activitiesDoor.ts calls them: without the last argument.
  expect(keepCourtMatchOfRun(OWNER, "a", "basketball", track, NOW + 41 * MIN)).toBe(
    false,
  );
  expect(loadCourtOutbox()).toEqual([]);
  expect(loadCourtMatch()).toEqual(under);
  keepCourtMatchFor(OWNER, "a", body, NOW);
  const fetchFn = answers();
  expect(await sendWaitingCourtMatches(API, "token", OWNER, { fetchFn }, NOW)).toBe(
    "done",
  );
  expect(fetchFn).not.toHaveBeenCalled();
  expect(keys()).toEqual(["7:a"]);
});

test("at «Save» the match under way waits for its run and leaves its file", () => {
  let under = basketWhistle(newBasket(NOW), NOW + MIN);
  under = basketTap(under, "three", NOW + 3 * MIN);
  saveCourtMatch(under);
  const track = [{ time_ms: NOW + 30_000 }, { time_ms: NOW + 40 * MIN }];
  const at = NOW + 41 * MIN;
  // Another sport's run, or a run without fixes, takes no match.
  expect(keepCourtMatchOfRun(OWNER, "a", "football", track, at, ON)).toBe(false);
  expect(keepCourtMatchOfRun(OWNER, "a", null, track, at, ON)).toBe(false);
  expect(keepCourtMatchOfRun(OWNER, "a", "basketball", [], at, ON)).toBe(false);
  // Nor does a run of another day.
  const later = track.map((fix) => ({ time_ms: fix.time_ms + DAY_MS }));
  expect(keepCourtMatchOfRun(OWNER, "a", "basketball", later, at + DAY_MS, ON)).toBe(
    false,
  );
  expect(loadCourtMatch()).toEqual(under);
  expect(keepCourtMatchOfRun(OWNER, "a", "basketball", track, at, ON)).toBe(true);
  expect(loadCourtMatch()).toBeNull();
  const [waiting] = loadCourtOutbox();
  expect([waiting.owner, waiting.key, waiting.keptMs]).toEqual([OWNER, "a", at]);
  expect(waiting.request.score_us).toBe(3);
  expect(waiting.request.periods).toEqual([{ from_s: 30, to_s: 2370 }]);
  expect(waiting.request.events).toEqual([{ kind: "three", period: 1, second: 120 }]);
  // «Discard» of the run takes it away.
  forgetCourtMatchFor(OWNER, "a");
  expect(loadCourtOutbox()).toEqual([]);
});

test("a match waits for its run, the latest one for each", () => {
  keepCourtMatchFor(OWNER, "a", body, NOW);
  keepCourtMatchFor(OWNER, "b", body, NOW);
  keepCourtMatchFor(OWNER, "a", { ...body, score_us: 70 }, NOW);
  expect(keys()).toEqual(["7:b", "7:a"]);
  expect(loadCourtOutbox()[1].request.score_us).toBe(70);
});

test("once the API has the run, its match goes and leaves the phone", async () => {
  keepCourtMatchFor(OWNER, "a", body, NOW);
  const fetchFn = answers({ status: 201, body: saved });
  expect(await send(fetchFn)).toBe("done");
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("http://api/me/court-matches/a");
  expect(init.method).toBe("PUT");
  expect(JSON.parse(String(init.body))).toEqual(example);
  expect(loadCourtOutbox()).toEqual([]);
});

test("the match of a run still on the phone waits with it", async () => {
  keepWaiting({
    id: "a",
    owner: OWNER,
    request: request as ActivityRequest,
  } as Waiting);
  keepCourtMatchFor(OWNER, "a", body, NOW);
  const fetchFn = answers();
  await send(fetchFn);
  expect(fetchFn).not.toHaveBeenCalled();
  expect(keys()).toEqual(["7:a"]);
});

test("without a network they wait; a body the API will not take is dropped", async () => {
  keepCourtMatchFor(OWNER, "a", body, NOW);
  keepCourtMatchFor(OWNER, "b", body, NOW);
  const away = answers(new Error("offline"));
  await send(away);
  expect(away).toHaveBeenCalledTimes(1);
  expect(keys()).toEqual(["7:a", "7:b"]);
  const refused = answers(
    { status: 422, body: apiError("invalid_request") },
    { status: 201, body: saved },
  );
  await send(refused);
  expect(refused).toHaveBeenCalledTimes(2);
  expect(loadCourtOutbox()).toEqual([]);
});

test("an API without court matches yet (404): the match waits, and is not asked in a loop", async () => {
  keepCourtMatchFor(OWNER, "a", body, NOW);
  keepCourtMatchFor(OWNER, "b", body, NOW);
  const notThere = { status: 404, body: apiError("http_error") };
  const first = answers(notThere, notThere);
  await send(first, NOW);
  // Both asked once, both still there.
  expect(first).toHaveBeenCalledTimes(2);
  expect(keys()).toEqual(["7:a", "7:b"]);
  // Round after round in the same hour: the API is not asked again.
  const quiet = answers();
  for (const later of [1, 1000, 10 * MIN, COURT_RETRY_MS - 1]) {
    await send(quiet, NOW + later);
  }
  expect(quiet).not.toHaveBeenCalled();
  // An hour later, once each; and when the API has them, they go.
  const again = answers(notThere, notThere);
  await send(again, NOW + COURT_RETRY_MS);
  expect(again).toHaveBeenCalledTimes(2);
  expect(keys()).toEqual(["7:a", "7:b"]);
  const there = answers({ status: 201, body: saved }, { status: 201, body: saved });
  await send(there, NOW + 2 * COURT_RETRY_MS);
  expect(loadCourtOutbox()).toEqual([]);
});

test("a 404 never asks more than once an hour over the 30 days, then the match is dropped", async () => {
  keepCourtMatchFor(OWNER, "a", body, NOW);
  const notThere = { status: 404, body: apiError("http_error") };
  const fetchFn = jest.fn(answers(...Array.from({ length: 800 }, () => notThere)));
  // A round every ten minutes for 31 days.
  const rounds = (31 * DAY_MS) / (10 * MIN);
  for (let i = 0; i <= rounds; i += 1) {
    await send(fetchFn, NOW + i * 10 * MIN);
  }
  expect(fetchFn.mock.calls.length).toBeLessThanOrEqual(COURT_WAIT_DAYS * 24 + 1);
  expect(fetchFn.mock.calls.length).toBeGreaterThan(COURT_WAIT_DAYS * 24 - 2);
  expect(loadCourtOutbox()).toEqual([]);
});

test("the file never holds more than its most for an account, the oldest leave", () => {
  for (let i = 0; i < COURT_OUTBOX_MAX + 5; i += 1) {
    keepCourtMatchFor(OWNER, `k${i}`, body, NOW + i);
  }
  keepCourtMatchFor(8, "other", body, NOW);
  const mine = loadCourtOutbox().filter((item) => item.owner === OWNER);
  expect(mine).toHaveLength(COURT_OUTBOX_MAX);
  expect(mine[0].key).toBe("k5");
  expect(mine[mine.length - 1].key).toBe(`k${COURT_OUTBOX_MAX + 4}`);
  expect(keys()).toContain("8:other");
});

test("a session that ended is told, and the match waits", async () => {
  keepCourtMatchFor(OWNER, "a", body, NOW);
  const fetchFn = answers({ status: 401, body: apiError("session_expired") });
  expect(await send(fetchFn)).toBe("session_ended");
  expect(keys()).toEqual(["7:a"]);
});

test("only the account signed in sends; an old match is dropped", async () => {
  keepCourtMatchFor(OWNER, "a", body, NOW);
  keepCourtMatchFor(8, "b", body, NOW);
  const fetchFn = answers();
  await send(fetchFn, NOW + (COURT_WAIT_DAYS + 1) * DAY_MS);
  expect(fetchFn).not.toHaveBeenCalled();
  expect(keys()).toEqual(["8:b"]);
  forgetCourtMatchesOf(8);
  expect(keys()).toEqual([]);
});

test("an account's court matches, waiting and under way, go with its data (account/phoneOwners.ts)", () => {
  // Account 7: one waiting and one under way. Account 8: the same.
  for (const owner of [OWNER, 8]) {
    setCurrentOwner(owner);
    keepCourtMatchFor(owner, `run-${owner}`, body, NOW);
    saveCourtMatch(basketWhistle(newBasket(NOW + owner), NOW + MIN));
  }
  forgetPhoneDataOf(OWNER);
  expect(keys()).toEqual(["8:run-8"]);
  setCurrentOwner(OWNER);
  expect(loadCourtMatch()).toBeNull();
  setCurrentOwner(8);
  expect(loadCourtMatch()?.startedMs).toBe(NOW + 8);
  // Nothing of account 7 is left in the two files, nor in their copies.
  for (const [uri, text] of written) {
    if (/court-match/.test(uri)) {
      expect(text).not.toContain('"owner":7');
    }
  }
});
