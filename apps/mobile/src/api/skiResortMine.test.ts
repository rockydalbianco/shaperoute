import board from "@shaperoute/shared-types/fixtures/ski-resort-board.json";
import lines from "@shaperoute/shared-types/fixtures/ski-resort-lines.json";
import mine from "@shaperoute/shared-types/fixtures/ski-resort-mine.json";

import { answers } from "../account/testing";
import {
  fetchSkiResortBoard,
  fetchSkiResortLines,
  fetchSkiResortMine,
  isSkiResortBoard,
  isSkiResortMine,
  skiResortLinesOf,
} from "./skiResortMine";

// One's own story at a resort (TASK-549 parts F2 and F3, ADR-0433): the same
// JSON as the API's tests of /ski-resorts/{id}/mine, /lines and /board.

const API = "http://api";
const replies = (...list: Parameters<typeof answers>): jest.Mock => answers(...list);

test("the examples are the bodies", () => {
  expect(isSkiResortMine(mine)).toBe(true);
  expect(isSkiResortMine({ ...mine, from: null, to: null })).toBe(true);
  expect(skiResortLinesOf(lines)).toEqual(lines);
  expect(isSkiResortBoard(board)).toBe(true);
});

test("a body the phone cannot read is not one's days", () => {
  expect(isSkiResortMine({ ...mine, days: -1 })).toBe(false);
  expect(isSkiResortMine({ ...mine, covered: "yes" })).toBe(false);
  expect(isSkiResortMine({ ...mine, pistes: { done: 4, total: 3, missing: [] } })).toBe(
    false,
  );
  expect(isSkiResortMine({ ...mine, lift_names: undefined })).toBe(false);
  expect(isSkiResortBoard({ ...board, rows: [{ rank: 0 }] })).toBe(false);
  expect(isSkiResortBoard(null)).toBe(false);
});

test("a line the phone cannot read is left out, not the map", () => {
  const [first, ...rest] = lines.lines;
  const odd = { ...first, kind: "road" };
  const short = { ...first, points: [[46.1, 11.0]] };
  expect(skiResortLinesOf({ ...lines, lines: [odd, short, ...rest] })).toEqual({
    ...lines,
    lines: rest,
  });
  expect(skiResortLinesOf({ resort_id: "6a0f3b1c", lines: [] })).toBeNull();
});

test("one's days at the resort are asked with the token", async () => {
  const fetchFn = replies({ status: 200, body: mine });
  const outcome = await fetchSkiResortMine(API, "tok", "6a0f3b1c", { fetchFn });
  expect(outcome).toEqual({ kind: "ok", value: mine });
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(`${API}/ski-resorts/6a0f3b1c/mine`);
  expect(init.method).toBe("GET");
  expect(new Headers(init.headers).get("Authorization")).toBe("Bearer tok");
});

test("the lines come back as the phone reads them", async () => {
  const [first] = lines.lines;
  const fetchFn = replies({
    status: 200,
    body: { ...lines, lines: [{ ...first, kind: "road" }, ...lines.lines] },
  });
  const outcome = await fetchSkiResortLines(API, "tok", "6a0f3b1c", { fetchFn });
  expect(outcome).toEqual({ kind: "ok", value: lines });
  expect(fetchFn.mock.calls[0][0]).toBe(`${API}/ski-resorts/6a0f3b1c/lines`);
});

test("the leaderboard is asked between two days", async () => {
  const fetchFn = replies({ status: 200, body: board });
  const outcome = await fetchSkiResortBoard(
    API,
    "tok",
    "6a0f3b1c",
    "2026-07-01",
    "2027-06-30",
    { fetchFn },
  );
  expect(outcome).toEqual({ kind: "ok", value: board });
  expect(fetchFn.mock.calls[0][0]).toBe(
    `${API}/ski-resorts/6a0f3b1c/board?from=2026-07-01&to=2027-06-30`,
  );
});

test("a body that is not the answer is not ok", async () => {
  const fetchFn = replies({ status: 200, body: { days: "none" } });
  const outcome = await fetchSkiResortMine(API, "tok", "6a0f3b1c", { fetchFn });
  expect(outcome.kind).not.toBe("ok");
});
