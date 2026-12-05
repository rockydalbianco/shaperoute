import match from "@shaperoute/shared-types/fixtures/match.json";
import list from "@shaperoute/shared-types/fixtures/match-list.json";
import type { MatchRequest } from "@shaperoute/shared-types";

import { answers as answered } from "../account/testing";
import {
  fetchMatch,
  fetchMatchList,
  isMatch,
  isMatchList,
  saveMatchOnApi,
} from "./matches";

const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);
// The match on the API (TASK-552 parts B2 and B3), with the contract's
// example.

const saved = {
  ...match,
  id: "a1b2c3d4",
  activity: "football",
  updated_at: "2026-12-04T10:00:00Z",
};

test("PUT and GET /me/matches/{key}", async () => {
  const fetchFn = answers({ status: 201, body: saved }, { status: 200, body: saved });
  const put = await saveMatchOnApi(
    "http://api",
    "t",
    "a1b2c3d4",
    match as MatchRequest,
    {
      fetchFn,
    },
  );
  expect(put).toEqual({ kind: "ok", value: saved });
  const got = await fetchMatch("http://api", "t", "a1b2c3d4", { fetchFn });
  expect(got.kind).toBe("ok");
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("http://api/me/matches/a1b2c3d4");
  expect(init.method).toBe("PUT");
  expect(fetchFn.mock.calls[1][1]?.method).toBe("GET");
});

test("an answer that is not a match is not taken for one", () => {
  expect(isMatch(saved)).toBe(true);
  expect(isMatch({ ...saved, activity: "running" })).toBe(false);
  expect(isMatch({ ...saved, score_us: -1 })).toBe(false);
  expect(isMatch(null)).toBe(false);
});

test("GET /me/matches asks for a sport between two days (part B4b)", async () => {
  const fetchFn = answers({ status: 200, body: list });
  const got = await fetchMatchList(
    "http://api",
    "t",
    "football",
    "2026-08-01",
    "2027-07-31",
    { fetchFn },
  );
  expect(got).toEqual({ kind: "ok", value: list });
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(
    "http://api/me/matches?sport=football&from=2026-08-01&to=2027-07-31",
  );
  expect(init.method).toBe("GET");
});

test("an answer that is not a season is not taken for one", () => {
  expect(isMatchList(list)).toBe(true);
  expect(isMatchList({ ...list, activity: "running" })).toBe(false);
  expect(isMatchList({ ...list, matches: [{ id: 1 }] })).toBe(false);
  expect(isMatchList({ ...list, totals: null })).toBe(false);
  expect(isMatchList(null)).toBe(false);
});
