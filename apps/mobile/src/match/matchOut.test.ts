import request from "@shaperoute/shared-types/fixtures/activity-request.json";
import match from "@shaperoute/shared-types/fixtures/match.json";

import { answers as answered, apiError } from "../account/testing";
import { keepWaiting, type Waiting } from "../activities/outbox";
import type { ActivityRequest } from "../api/activities";
import type { MatchRequest } from "@shaperoute/shared-types";
import {
  forgetMatchesOf,
  keepMatchFor,
  loadMatchOutbox,
  MATCH_WAIT_DAYS,
  sendWaitingMatches,
} from "./matchOut";

const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);
// The match of a run just saved (TASK-552 part B3): kept on the phone, sent
// once the API has the run, as the gear (gear/gearOut.ts).

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const API = "http://api";
const OWNER = 7;
const NOW = 1_800_000_000_000;
const DAY_MS = 86_400_000;
const body = match as MatchRequest;
const saved = {
  ...match,
  id: "a",
  activity: "football",
  updated_at: "2026-12-04T10:00:00Z",
};

beforeEach(() => written.clear());

function keys(): string[] {
  return loadMatchOutbox().map((item) => `${item.owner}:${item.key}`);
}

test("a match waits for its run, the latest one for each", () => {
  keepMatchFor(OWNER, "a", body, NOW);
  keepMatchFor(OWNER, "b", body, NOW);
  keepMatchFor(OWNER, "a", { ...body, score_us: 5 }, NOW);
  expect(keys()).toEqual(["7:b", "7:a"]);
  expect(loadMatchOutbox()[1].request.score_us).toBe(5);
});

test("once the API has the run, its match goes and leaves the phone", async () => {
  keepMatchFor(OWNER, "a", body, NOW);
  const fetchFn = answers({ status: 201, body: saved });
  expect(await sendWaitingMatches(API, "token", OWNER, { fetchFn }, NOW)).toBe("done");
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("http://api/me/matches/a");
  expect(init.method).toBe("PUT");
  expect(JSON.parse(String(init.body))).toEqual(match);
  expect(loadMatchOutbox()).toEqual([]);
});

test("the match of a run still on the phone waits with it", async () => {
  keepWaiting({
    id: "a",
    owner: OWNER,
    request: request as ActivityRequest,
  } as Waiting);
  keepMatchFor(OWNER, "a", body, NOW);
  const fetchFn = answers();
  await sendWaitingMatches(API, "token", OWNER, { fetchFn }, NOW);
  expect(fetchFn).not.toHaveBeenCalled();
  expect(keys()).toEqual(["7:a"]);
});

test("without a network they wait; the API's no drops one", async () => {
  keepMatchFor(OWNER, "a", body, NOW);
  keepMatchFor(OWNER, "b", body, NOW);
  const away = answers(new Error("offline"));
  await sendWaitingMatches(API, "token", OWNER, { fetchFn: away }, NOW);
  expect(keys()).toEqual(["7:a", "7:b"]);
  const refused = answers(
    { status: 422, body: apiError("invalid_request") },
    { status: 404, body: apiError("http_error") },
  );
  await sendWaitingMatches(API, "token", OWNER, { fetchFn: refused }, NOW);
  expect(refused).toHaveBeenCalledTimes(2);
  expect(loadMatchOutbox()).toEqual([]);
});

test("a session that ended is told, and the match waits", async () => {
  keepMatchFor(OWNER, "a", body, NOW);
  const fetchFn = answers({ status: 401, body: apiError("session_expired") });
  expect(await sendWaitingMatches(API, "token", OWNER, { fetchFn }, NOW)).toBe(
    "session_ended",
  );
  expect(keys()).toEqual(["7:a"]);
});

test("only the account signed in sends; an old match is dropped", async () => {
  keepMatchFor(OWNER, "a", body, NOW);
  keepMatchFor(8, "b", body, NOW);
  const fetchFn = answers();
  await sendWaitingMatches(
    API,
    "token",
    OWNER,
    { fetchFn },
    NOW + (MATCH_WAIT_DAYS + 1) * DAY_MS,
  );
  expect(fetchFn).not.toHaveBeenCalled();
  expect(keys()).toEqual(["8:b"]);
  forgetMatchesOf(8);
  expect(keys()).toEqual([]);
});

test("an answer that is not a «no» drops nothing, nor holds the next (TASK-705)", async () => {
  const answer = { status: 201, body: saved };
  for (const later of [
    { status: 404, body: apiError("http_error", "Not Found") },
    { status: 500, body: apiError("engine_error") },
    // The page of a public Wi-Fi.
    { status: 200, body: "Log in" },
  ]) {
    keepMatchFor(OWNER, "a", body, NOW);
    keepMatchFor(OWNER, "b", body, NOW);
    const older = answers(later, answer);
    expect(await sendWaitingMatches(API, "token", OWNER, { fetchFn: older }, NOW)).toBe(
      "done",
    );
    expect(older).toHaveBeenCalledTimes(2);
    expect(keys()).toEqual(["7:a"]);
    await sendWaitingMatches(API, "token", OWNER, { fetchFn: answers(answer) }, NOW);
    expect(loadMatchOutbox()).toEqual([]);
  }
});

test("with the API's database away they all wait; its own 404 drops one", async () => {
  keepMatchFor(OWNER, "a", body, NOW);
  keepMatchFor(OWNER, "b", body, NOW);
  const busy = answers({ status: 503, body: apiError("accounts_unavailable") });
  await sendWaitingMatches(API, "token", OWNER, { fetchFn: busy }, NOW);
  expect(busy).toHaveBeenCalledTimes(1);
  expect(keys()).toEqual(["7:a", "7:b"]);
  const unknown = "No activity with this key.";
  const gone = answers(
    { status: 404, body: apiError("http_error", unknown) },
    { status: 201, body: saved },
  );
  await sendWaitingMatches(API, "token", OWNER, { fetchFn: gone }, NOW);
  expect(loadMatchOutbox()).toEqual([]);
});
