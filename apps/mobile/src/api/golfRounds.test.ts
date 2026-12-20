import saved from "@shaperoute/shared-types/fixtures/golf-round.json";
import list from "@shaperoute/shared-types/fixtures/golf-round-list.json";
import example from "@shaperoute/shared-types/fixtures/golf-round-request.json";
import type { GolfRoundRequest } from "@shaperoute/shared-types/src/golf";

import { answers as answered, apiError } from "../account/testing";
import {
  fetchGolfRound,
  fetchGolfRoundList,
  isGolfRound,
  isGolfRoundList,
  isGolfRoundRow,
  saveGolfRoundOnApi,
} from "./golfRounds";

const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);

// A round of golf on the API (TASK-552 parts C1 and C3): the paths, and the
// guards on the contract's examples.

const API = "http://api";

test("the contract's examples pass the guards, odd ones do not", () => {
  expect(isGolfRound(saved)).toBe(true);
  expect(isGolfRoundList(list)).toBe(true);
  expect(isGolfRound({ ...saved, holes_count: 12 })).toBe(false);
  expect(isGolfRound({ ...saved, score: { ...saved.score, to_par: "6" } })).toBe(false);
  expect(isGolfRound({ ...saved, holes: [{ number: 1 }] })).toBe(false);
  const [row] = list.rounds;
  expect(isGolfRoundRow({ ...row, indoor: null })).toBe(false);
  expect(isGolfRoundList({ ...list, bests: { ...list.bests, best: { id: 1 } } })).toBe(
    false,
  );
  expect(isGolfRoundList({ ...list, totals: null })).toBe(false);
});

test("PUT and GET of a round, by its run's key", async () => {
  const fetchFn = answers({ status: 200, body: saved }, { status: 200, body: saved });
  const request = example as GolfRoundRequest;
  const put = await saveGolfRoundOnApi(API, "token", "a b", request, { fetchFn });
  expect(put).toEqual({ kind: "ok", value: saved });
  const got = await fetchGolfRound(API, "token", "a b", { fetchFn });
  expect(got.kind).toBe("ok");
  const [[url, init], [again]] = fetchFn.mock.calls as [string, RequestInit][];
  expect(url).toBe("http://api/me/golf-rounds/a%20b");
  expect(init.method).toBe("PUT");
  expect(JSON.parse(String(init.body))).toEqual(example);
  expect(again).toBe(url);
});

test("the list between two days", async () => {
  const fetchFn = answers({ status: 200, body: list });
  const got = await fetchGolfRoundList(API, "token", "2026-01-01", "2026-12-31", {
    fetchFn,
  });
  expect(got).toEqual({ kind: "ok", value: list });
  expect(fetchFn.mock.calls[0][0]).toBe(
    "http://api/me/golf-rounds?from=2026-01-01&to=2026-12-31",
  );
});

test("a 404 is the API's answer, not a bad one", async () => {
  const fetchFn = answers({ status: 404, body: apiError("http_error") });
  const got = await fetchGolfRound(API, "token", "a", { fetchFn });
  expect(got.kind).toBe("api_error");
});
