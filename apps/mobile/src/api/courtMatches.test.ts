import request from "@shaperoute/shared-types/fixtures/court-match-request-basketball.json";
import list from "@shaperoute/shared-types/fixtures/court-match-list.json";
import type { CourtMatchRequest } from "@shaperoute/shared-types";

import { answers as answered } from "../account/testing";
import {
  fetchCourtMatch,
  fetchCourtMatchList,
  isCourtMatch,
  isCourtMatchList,
  isCourtMatchRow,
  saveCourtMatchOnApi,
} from "./courtMatches";

const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);
// The match of basketball, tennis and padel on the API (TASK-552 parts D1,
// H1 and D2a), with the contract's examples.

const saved = {
  format: null,
  sets: null,
  ...request,
  id: "a1b2c3d4",
  activity: "basketball",
  updated_at: "2026-12-12T10:00:00Z",
};

test("PUT and GET /me/court-matches/{key}", async () => {
  const fetchFn = answers({ status: 201, body: saved }, { status: 200, body: saved });
  const put = await saveCourtMatchOnApi(
    "http://api",
    "t",
    "a1 b2",
    request as CourtMatchRequest,
    { fetchFn },
  );
  expect(put).toEqual({ kind: "ok", value: saved });
  const got = await fetchCourtMatch("http://api", "t", "a1 b2", { fetchFn });
  expect(got.kind).toBe("ok");
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("http://api/me/court-matches/a1%20b2");
  expect(init.method).toBe("PUT");
  expect(JSON.parse(String(init.body))).toEqual(request);
  expect(fetchFn.mock.calls[1][1]?.method).toBe("GET");
});

test("an answer that is not a court match is not taken for one", () => {
  expect(isCourtMatch(saved)).toBe(true);
  expect(isCourtMatch({ ...saved, sets: [{ us: 6, them: 4 }] })).toBe(true);
  // Football has its own endpoints.
  expect(isCourtMatch({ ...saved, activity: "football" })).toBe(false);
  expect(isCourtMatch({ ...saved, score_us: -1 })).toBe(false);
  expect(isCourtMatch({ ...saved, periods: null })).toBe(false);
  expect(isCourtMatch({ ...saved, sets: [{ us: 6 }] })).toBe(false);
  expect(isCourtMatch(null)).toBe(false);
});

test("GET /me/court-matches asks for a sport between two days", async () => {
  const fetchFn = answers({ status: 200, body: list });
  const got = await fetchCourtMatchList(
    "http://api",
    "t",
    "basketball",
    "2026-08-01",
    "2027-07-31",
    { fetchFn },
  );
  expect(got).toEqual({ kind: "ok", value: list });
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(
    "http://api/me/court-matches?sport=basketball&from=2026-08-01&to=2027-07-31",
  );
  expect(init.method).toBe("GET");
});

test("an answer that is not a season is not taken for one", () => {
  expect(isCourtMatchList(list)).toBe(true);
  expect(isCourtMatchList({ ...list, activity: "futsal" })).toBe(false);
  expect(isCourtMatchList({ ...list, matches: [{ id: 1 }] })).toBe(false);
  expect(isCourtMatchList({ ...list, totals: null })).toBe(false);
  expect(isCourtMatchList({ ...list, records: { points: 8, distance: null } })).toBe(
    false,
  );
  expect(isCourtMatchList(null)).toBe(false);
});

test("a row without its match is a row; one with a tap that is no count is not", () => {
  const [bare, full] = list.matches;
  expect(isCourtMatchRow(bare)).toBe(true);
  expect(isCourtMatchRow(full)).toBe(true);
  // Tennis and padel: no points, their sets.
  expect(
    isCourtMatchRow({
      ...full,
      points: null,
      taps: { ace: 3 },
      sets: [{ us: 6, them: 3 }],
    }),
  ).toBe(true);
  expect(isCourtMatchRow({ ...full, taps: { two: -1 } })).toBe(false);
  expect(isCourtMatchRow({ ...full, taps: null })).toBe(false);
  expect(isCourtMatchRow({ ...full, score_us: "58" })).toBe(false);
});
