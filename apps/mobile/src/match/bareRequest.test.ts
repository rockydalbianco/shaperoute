import tennis from "@shaperoute/shared-types/fixtures/court-match-request-tennis.json";
import match from "@shaperoute/shared-types/fixtures/match.json";
import type { CourtMatchRequest, MatchRequest } from "@shaperoute/shared-types";

import { answers as answered, apiError } from "../account/testing";
import { bareCourt, bareMatch, timesRefused } from "./bareRequest";
import {
  keepCourtMatchFor,
  loadCourtOutbox,
  sendWaitingCourtMatches,
} from "./courtOut";
import { keepMatchFor, loadMatchOutbox, sendWaitingMatches } from "./matchOut";

// TASK-700: a match the API refuses for its halves, periods or times goes
// once more without them, instead of leaving the phone score and all.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);
const API = "http://api";
const OWNER = 7;
const NOW = 1_800_000_000_000;
const football = match as MatchRequest;
const sets = tennis as CourtMatchRequest;
const HALVES_AFTER = "The halves are not inside the run.";
const refusedTimes = (message = HALVES_AFTER) => ({
  status: 422,
  body: apiError("invalid_request", message),
});
const savedFootball = {
  ...match,
  id: "a",
  activity: "football",
  updated_at: "2026-12-04T10:00:00Z",
};
const savedTennis = {
  ...tennis,
  position: null,
  court: null,
  heat: null,
  id: "a",
  activity: "tennis",
  updated_at: "2026-12-12T10:00:00Z",
};

function sentBody(fetchFn: jest.Mock, call: number): Record<string, unknown> {
  const [, init] = fetchFn.mock.calls[call] as [string, RequestInit];
  return JSON.parse(String(init.body)) as Record<string, unknown>;
}

beforeEach(() => written.clear());

describe("timesRefused", () => {
  const no = (message: string) =>
    ({
      kind: "api_error",
      code: "invalid_request",
      message,
      retryAfterS: null,
      suggested_distance_m: null,
    }) as const;

  test("the API's words about halves, periods and times", () => {
    expect(timesRefused(no(HALVES_AFTER))).toBe(true);
    expect(
      timesRefused(
        no("halves.1: Value error, a half ends after it begins, within an hour"),
      ),
    ).toBe(true);
    expect(timesRefused(no("Value error, an event is inside its period"))).toBe(true);
  });

  test("not for anything else, nor with something else beside", () => {
    expect(timesRefused(no("This position is not one of this sport."))).toBe(false);
    expect(
      timesRefused(
        no(`${HALVES_AFTER}; Value error, at most 2 yellow card(s) in a match`),
      ),
    ).toBe(false);
    expect(
      timesRefused({
        kind: "api_error",
        code: "http_error",
        message: HALVES_AFTER,
        retryAfterS: null,
        suggested_distance_m: null,
      }),
    ).toBe(false);
    expect(timesRefused({ kind: "ok", value: null })).toBe(false);
  });
});

test("a bare match keeps all but its halves and its minutes", () => {
  const bare = bareMatch(football);
  expect(bare).toEqual({
    ...football,
    halves: [],
    events: (football.events ?? []).map((e) => ({
      kind: e.kind,
      half: null,
      second: null,
    })),
  });
  const court = bareCourt(sets);
  expect(court.sets).toEqual(sets.sets);
  expect(court.score_us).toBe(2);
  expect(court.opponent).toBe("Circolo Lago");
  expect(court.periods).toEqual([]);
  expect(court.events?.every((e) => e.period === null && e.second === null)).toBe(true);
});

test("football: refused for its halves, sent once more without them, then kept", async () => {
  keepMatchFor(OWNER, "a", football, NOW);
  const first = answers(refusedTimes());
  await sendWaitingMatches(API, "token", OWNER, { fetchFn: first }, NOW);
  const [waiting] = loadMatchOutbox();
  expect(waiting.bare).toBe(true);
  expect(waiting.request).toEqual(bareMatch(football));
  const second = answers({ status: 201, body: savedFootball });
  await sendWaitingMatches(API, "token", OWNER, { fetchFn: second }, NOW);
  expect(sentBody(second, 0)).toMatchObject({ halves: [], score_us: 4, score_them: 2 });
  expect(loadMatchOutbox()).toEqual([]);
});

test("football: only once; a second no drops it as before", async () => {
  keepMatchFor(OWNER, "a", football, NOW);
  const fetchFn = answers(refusedTimes(), refusedTimes());
  await sendWaitingMatches(API, "token", OWNER, { fetchFn }, NOW);
  await sendWaitingMatches(API, "token", OWNER, { fetchFn }, NOW);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(loadMatchOutbox()).toEqual([]);
});

test("football: a no for anything else drops it as before", async () => {
  keepMatchFor(OWNER, "a", football, NOW);
  const fetchFn = answers({
    status: 422,
    body: apiError("invalid_request", "This position is not one of this sport."),
  });
  await sendWaitingMatches(API, "token", OWNER, { fetchFn }, NOW);
  expect(loadMatchOutbox()).toEqual([]);
});

test("tennis: refused for its periods, sent once more with its sets", async () => {
  keepCourtMatchFor(OWNER, "a", sets, NOW);
  const fetchFn = answers(
    refusedTimes(
      "periods.2: Value error, a period ends after it begins, within three hours",
    ),
    { status: 201, body: savedTennis },
  );
  await sendWaitingCourtMatches(API, "token", OWNER, { fetchFn }, NOW, true);
  expect(loadCourtOutbox()[0].bare).toBe(true);
  await sendWaitingCourtMatches(API, "token", OWNER, { fetchFn }, NOW, true);
  expect(sentBody(fetchFn, 1)).toMatchObject({
    periods: [],
    sets: sets.sets,
    score_us: 2,
  });
  expect(loadCourtOutbox()).toEqual([]);
});

test("tennis: only once", async () => {
  keepCourtMatchFor(OWNER, "a", sets, NOW);
  const fetchFn = answers(refusedTimes(), refusedTimes());
  await sendWaitingCourtMatches(API, "token", OWNER, { fetchFn }, NOW, true);
  await sendWaitingCourtMatches(API, "token", OWNER, { fetchFn }, NOW, true);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(loadCourtOutbox()).toEqual([]);
});
