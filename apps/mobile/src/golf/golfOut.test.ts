import request from "@shaperoute/shared-types/fixtures/activity-request.json";
import saved from "@shaperoute/shared-types/fixtures/golf-round.json";
import example from "@shaperoute/shared-types/fixtures/golf-round-request.json";
import type { GolfRoundRequest } from "@shaperoute/shared-types/src/golf";

import { setCurrentOwner } from "../account/currentOwner";
import { forgetPhoneDataOf } from "../account/phoneOwners";
import { answers as answered, apiError } from "../account/testing";
import { keepWaiting, type Waiting } from "../activities/outbox";
import type { ActivityRequest } from "../api/activities";
import { GOLF_ON } from "./golfOn";
import {
  forgetGolfRoundFor,
  forgetGolfRoundsOf,
  GOLF_OUTBOX_FILE,
  GOLF_OUTBOX_MAX,
  GOLF_RETRY_MS,
  GOLF_WAIT_DAYS,
  keepGolfRoundFor,
  keepGolfRoundOfRun,
  loadGolfOutbox,
  sendWaitingGolfRounds,
} from "./golfOut";
import { golfPutt, golfStroke, newGolfRound } from "./golfState";
import { loadGolfRound, saveGolfRound } from "./golfStore";
import { rememberedPars, rememberPars } from "./parMemory";

const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);

// The round of a run just saved (TASK-552 part C3): kept on the phone, sent
// once the API has the run, as a court match (match/courtOut.ts); it waits
// for an API that has no rounds yet, without asking in a loop and without
// growing for ever. All of it behind a switch that is off.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const API = "http://api";
const OWNER = 7;
const NOW = 1_800_000_000_000;
const DAY_MS = 86_400_000;
const MIN = 60_000;
const body = example as GolfRoundRequest;
const COURSE = "way/123456789";
const ON = true;

beforeEach(() => {
  written.clear();
  setCurrentOwner(OWNER);
});

function keys(): string[] {
  return loadGolfOutbox().map((item) => `${item.owner}:${item.key}`);
}

function send(fetchFn: jest.Mock, nowMs: number = NOW, on: boolean = ON) {
  return sendWaitingGolfRounds(API, "token", OWNER, { fetchFn }, nowMs, on);
}

function underWay() {
  const round = newGolfRound(NOW + MIN, 9, { osm: COURSE, name: "Lakeside" }, { 1: 4 });
  return golfPutt(golfStroke(round));
}

const track = [{ time_ms: NOW }, { time_ms: NOW + 200 * MIN }];
const at = NOW + 201 * MIN;

test("the switch is off", () => {
  expect(GOLF_ON).toBe(false);
  expect(GOLF_OUTBOX_FILE).toBe("golf-round-outbox.json");
});

test("off, nothing is kept at «Save» and nothing is sent", async () => {
  const round = underWay();
  saveGolfRound(round);
  // As activitiesDoor.ts calls them: without the last argument.
  expect(keepGolfRoundOfRun(OWNER, "a", "golf", track, at)).toBe(false);
  expect(loadGolfOutbox()).toEqual([]);
  expect(loadGolfRound()).toEqual(round);
  expect(rememberedPars(OWNER, COURSE)).toEqual({});
  keepGolfRoundFor(OWNER, "a", body, NOW);
  const fetchFn = answers();
  expect(await sendWaitingGolfRounds(API, "token", OWNER, { fetchFn }, NOW)).toBe(
    "done",
  );
  expect(fetchFn).not.toHaveBeenCalled();
  expect(keys()).toEqual(["7:a"]);
});

test("at «Save» the round under way waits for its run, and its pars are remembered", () => {
  saveGolfRound(underWay());
  // Another sport's run, or a run without fixes, takes no round.
  expect(keepGolfRoundOfRun(OWNER, "a", "basketball", track, at, ON)).toBe(false);
  expect(keepGolfRoundOfRun(OWNER, "a", null, track, at, ON)).toBe(false);
  expect(keepGolfRoundOfRun(OWNER, "a", "golf", [], at, ON)).toBe(false);
  const later = track.map((fix) => ({ time_ms: fix.time_ms + DAY_MS }));
  expect(keepGolfRoundOfRun(OWNER, "a", "golf", later, at + DAY_MS, ON)).toBe(false);
  expect(loadGolfRound()).not.toBeNull();
  expect(keepGolfRoundOfRun(OWNER, "a", "golf", track, at, ON)).toBe(true);
  expect(loadGolfRound()).toBeNull();
  const [waiting] = loadGolfOutbox();
  expect([waiting.owner, waiting.key, waiting.keptMs]).toEqual([OWNER, "a", at]);
  expect(waiting.request).toEqual({
    holes_count: 9,
    course_name: "Lakeside",
    course_osm: COURSE,
    holes: [{ number: 1, par: 4, strokes: 2, putts: 1, fairway_hit: null }],
  });
  expect(rememberedPars(OWNER, COURSE)).toEqual({ 1: 4 });
  // «Discard» of the run takes it away.
  forgetGolfRoundFor(OWNER, "a");
  expect(loadGolfOutbox()).toEqual([]);
});

test("a round with no hole played sends nothing, and is over", () => {
  saveGolfRound(newGolfRound(NOW + MIN, 18, { osm: COURSE }, { 2: 5 }));
  expect(keepGolfRoundOfRun(OWNER, "a", "golf", track, at, ON)).toBe(false);
  expect(loadGolfOutbox()).toEqual([]);
  expect(loadGolfRound()).toBeNull();
  expect(rememberedPars(OWNER, COURSE)).toEqual({ 2: 5 });
});

test("once the API has the run, its round goes and leaves the phone", async () => {
  keepGolfRoundFor(OWNER, "a", body, NOW);
  keepGolfRoundFor(OWNER, "b", body, NOW);
  keepGolfRoundFor(OWNER, "a", { ...body, holes_count: 18 }, NOW);
  expect(keys()).toEqual(["7:b", "7:a"]);
  const fetchFn = answers({ status: 200, body: saved }, { status: 200, body: saved });
  expect(await send(fetchFn)).toBe("done");
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("http://api/me/golf-rounds/b");
  expect(init.method).toBe("PUT");
  expect(JSON.parse(String(init.body))).toEqual(example);
  expect(loadGolfOutbox()).toEqual([]);
});

test("the round of a run still on the phone waits with it", async () => {
  keepWaiting({
    id: "a",
    owner: OWNER,
    request: request as ActivityRequest,
  } as Waiting);
  keepGolfRoundFor(OWNER, "a", body, NOW);
  const fetchFn = answers();
  await send(fetchFn);
  expect(fetchFn).not.toHaveBeenCalled();
  expect(keys()).toEqual(["7:a"]);
});

test("without a network they wait; a body the API will not take is dropped", async () => {
  keepGolfRoundFor(OWNER, "a", body, NOW);
  keepGolfRoundFor(OWNER, "b", body, NOW);
  const away = answers(new Error("offline"));
  await send(away);
  expect(away).toHaveBeenCalledTimes(1);
  expect(keys()).toEqual(["7:a", "7:b"]);
  const refused = answers(
    { status: 422, body: apiError("invalid_request") },
    { status: 200, body: saved },
  );
  await send(refused);
  expect(refused).toHaveBeenCalledTimes(2);
  expect(loadGolfOutbox()).toEqual([]);
});

test("an API without rounds yet (404): the round waits, asked once an hour", async () => {
  keepGolfRoundFor(OWNER, "a", body, NOW);
  const notThere = { status: 404, body: apiError("http_error") };
  const first = answers(notThere);
  await send(first, NOW);
  expect(first).toHaveBeenCalledTimes(1);
  const quiet = answers();
  for (const later of [1, 10 * MIN, GOLF_RETRY_MS - 1]) {
    await send(quiet, NOW + later);
  }
  expect(quiet).not.toHaveBeenCalled();
  const there = answers({ status: 200, body: saved });
  await send(there, NOW + GOLF_RETRY_MS);
  expect(there).toHaveBeenCalledTimes(1);
  expect(loadGolfOutbox()).toEqual([]);
});

test("the file never holds more than its most for an account; an old round is dropped", async () => {
  for (let i = 0; i < GOLF_OUTBOX_MAX + 5; i += 1) {
    keepGolfRoundFor(OWNER, `k${i}`, body, NOW + i);
  }
  keepGolfRoundFor(8, "other", body, NOW);
  const mine = loadGolfOutbox().filter((item) => item.owner === OWNER);
  expect(mine).toHaveLength(GOLF_OUTBOX_MAX);
  expect(mine[0].key).toBe("k5");
  const fetchFn = answers();
  await send(fetchFn, NOW + (GOLF_WAIT_DAYS + 1) * DAY_MS);
  expect(fetchFn).not.toHaveBeenCalled();
  expect(keys()).toEqual(["8:other"]);
  forgetGolfRoundsOf(8);
  expect(keys()).toEqual([]);
});

test("a session that ended is told, and the round waits", async () => {
  keepGolfRoundFor(OWNER, "a", body, NOW);
  const fetchFn = answers({ status: 401, body: apiError("session_expired") });
  expect(await send(fetchFn)).toBe("session_ended");
  expect(keys()).toEqual(["7:a"]);
});

test("an account's rounds, waiting and under way, and its pars go with its data, another's stay (account/phoneOwners.ts)", () => {
  for (const owner of [OWNER, 8]) {
    setCurrentOwner(owner);
    keepGolfRoundFor(owner, `run-${owner}`, body, NOW);
    saveGolfRound(newGolfRound(NOW + owner, 9));
    rememberPars(owner, COURSE, { 1: owner === OWNER ? 4 : 5 });
  }
  forgetPhoneDataOf(OWNER);
  expect(keys()).toEqual(["8:run-8"]);
  expect(rememberedPars(OWNER, COURSE)).toEqual({});
  expect(rememberedPars(8, COURSE)).toEqual({ 1: 5 });
  setCurrentOwner(OWNER);
  expect(loadGolfRound()).toBeNull();
  setCurrentOwner(8);
  expect(loadGolfRound()?.startedMs).toBe(NOW + 8);
  // Nothing of account 7 is left in the three files, nor in their copies.
  for (const [uri, text] of written) {
    if (/golf-/.test(uri)) {
      expect(text).not.toContain('"owner":7');
    }
  }
});
