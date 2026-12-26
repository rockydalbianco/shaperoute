/**
 * The lives whose end the server may not have heard (TASK-592 part G1-8), in
 * a file of the phone: a line from when a live is made until the server has
 * its end, one an account, for a day; sent again only once nobody else is
 * sending it.
 */
import {
  activityOver,
  forgetLiveEndsOf,
  LIVE_ENDS_FILE,
  liveAsked,
  liveEndAsked,
  liveEndHeard,
  liveEndNotHeard,
  liveKept,
  liveLost,
  liveMade,
  liveNotMade,
  livesToEnd,
  liveUnheard,
  MAX_LIVE_ENDS,
  onLiveToEnd,
  reopenLiveEnds,
  serverReached,
} from "./liveEnds";

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const FILE = `file:///documents/${LIVE_ENDS_FILE}`;

const ADA = 7;
const BOB = 8;
const T0 = Date.parse("2026-12-26T10:00:00Z");
const HOUR = 3600 * 1000;

function lines(): { owner: number; id: string | null }[] {
  return JSON.parse(files.get(FILE) ?? "[]");
}

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
  files.clear();
  reopenLiveEnds();
});

afterEach(() => {
  jest.useRealTimers();
});

test("a live is written down as it is made, and goes when the server has its end", () => {
  liveMade(ADA, "a");
  expect(lines()).toEqual([{ owner: ADA, id: "a", madeMs: T0, end: null }]);
  liveEndAsked("a", { kind: "stopped" });
  // Who sends it is at it: nothing to do from here.
  expect(livesToEnd(ADA)).toEqual([]);
  liveEndHeard("a");
  expect(files.has(FILE)).toBe(false);
  expect(livesToEnd(ADA)).toEqual([]);
});

test("an end not heard is to be told again, and that is said", () => {
  const told = jest.fn();
  const stop = onLiveToEnd(told);
  liveMade(ADA, "a");
  const stats = { distance_m: 12_400, duration_s: 4800, kcal: 700, heart_bpm: 151 };
  liveEndAsked("a", { kind: "finished", atMs: T0, stats });
  expect(told).not.toHaveBeenCalled();
  liveEndNotHeard("a");
  expect(told).toHaveBeenCalledTimes(1);
  // Its numbers, but for the heart rate; and never a position.
  expect(livesToEnd(ADA)).toEqual([
    {
      owner: ADA,
      id: "a",
      madeMs: T0,
      end: { kind: "finished", atMs: T0, stats: { ...stats, heart_bpm: null } },
    },
  ]);
  stop();
  liveEndNotHeard("a");
  expect(told).toHaveBeenCalledTimes(1);
});

test("«Stop sharing» counts more than the end of the activity, whichever comes first", () => {
  const finished = { kind: "finished", atMs: T0, stats: {} } as const;
  for (const asked of [
    [finished, { kind: "stopped" }],
    [{ kind: "stopped" }, finished],
  ] as const) {
    liveMade(ADA, "a");
    asked.forEach((end) => liveEndAsked("a", end));
    liveEndNotHeard("a");
    expect(livesToEnd(ADA).map((live) => live.end)).toEqual([{ kind: "stopped" }]);
  }
});

test("turned away by the server in the middle: to be seen to, and nobody ended it", () => {
  liveMade(ADA, "a");
  liveEndNotHeard("a");
  expect(livesToEnd(ADA)).toMatchObject([{ id: "a", end: null }]);
});

test("the end of an activity is said, for a live that waited for it", () => {
  const told = jest.fn();
  const stop = onLiveToEnd(told);
  activityOver();
  expect(told).toHaveBeenCalledTimes(1);
  stop();
  activityOver();
  expect(told).toHaveBeenCalledTimes(1);
});

test("a live asked for is written before its answer: with none, it may be on the server", () => {
  liveMade(ADA, "a");
  liveAsked(ADA);
  // Its answer may still come. The one before goes on until then.
  expect(liveLost(ADA)).toBe(false);
  expect(liveKept("a")).toBe(true);
  expect(lines().map((line) => line.id)).toEqual(["a", null]);
  // Not its end to tell: there is no knowing which one it is.
  liveEndNotHeard("a");
  expect(livesToEnd(ADA).map((live) => live.id)).toEqual(["a"]);
  // The app closed in that wait.
  reopenLiveEnds();
  expect(liveLost(ADA)).toBe(true);
  expect(liveLost(BOB)).toBe(false);
  jest.setSystemTime(T0 + 24 * HOUR);
  expect(liveLost(ADA)).toBe(false);
});

test("a live asked for is lost only without an answer, and until it is found", () => {
  const told = jest.fn();
  onLiveToEnd(told);
  liveMade(BOB, "b");
  for (const answered of [
    () => liveMade(ADA, "a"),
    () => liveNotMade(ADA),
    () => {
      liveUnheard(ADA);
      expect(liveLost(ADA)).toBe(true);
      expect(told).toHaveBeenCalledTimes(1);
      liveNotMade(ADA);
    },
  ]) {
    liveAsked(ADA);
    liveAsked(ADA);
    expect(lines().filter((line) => line.id === null)).toHaveLength(1);
    answered();
    expect(liveLost(ADA)).toBe(false);
    expect(lines().some((line) => line.id === null)).toBe(false);
    expect(liveKept("b")).toBe(true);
  }
  // Without an account nothing is written.
  liveAsked(null);
  liveUnheard(null);
  liveNotMade(null);
  expect(told).toHaveBeenCalledTimes(1);
  // Reached by another request: what waits does not wait for its turn.
  serverReached();
  expect(told).toHaveBeenCalledTimes(2);
});

test("the app closed in the middle: its live is to be told of when it opens again", () => {
  liveMade(ADA, "a");
  expect(livesToEnd(ADA)).toEqual([]);
  reopenLiveEnds();
  expect(livesToEnd(ADA)).toMatchObject([{ id: "a", end: null }]);
});

test("a new live lets go of the account's one before, and of nobody else's", () => {
  liveMade(BOB, "b");
  liveMade(ADA, "a");
  liveEndAsked("a", { kind: "stopped" });
  liveEndNotHeard("a");
  liveMade(ADA, "a2");
  expect(lines().map((line) => line.id)).toEqual(["b", "a2"]);
  expect(livesToEnd(ADA)).toEqual([]);
  // A late word on the one before changes nothing.
  liveEndNotHeard("a");
  liveEndHeard("a");
  expect(lines().map((line) => line.id)).toEqual(["b", "a2"]);
  expect(livesToEnd(ADA)).toEqual([]);
});

test("each account has its own, and they go with its data", () => {
  for (const [owner, id] of [
    [ADA, "a"],
    [BOB, "b"],
  ] as const) {
    liveMade(owner, id);
    liveEndNotHeard(id);
  }
  expect(livesToEnd(ADA).map((live) => live.id)).toEqual(["a"]);
  expect(livesToEnd(BOB).map((live) => live.id)).toEqual(["b"]);
  forgetLiveEndsOf(ADA);
  expect(lines().map((line) => line.id)).toEqual(["b"]);
  // With nobody signed in no live is made: nothing is written.
  liveMade(null, "c");
  expect(lines().map((line) => line.id)).toEqual(["b"]);
});

test("a day later the live is over by itself, and its line goes", () => {
  liveMade(ADA, "a");
  liveEndNotHeard("a");
  jest.setSystemTime(T0 + 24 * HOUR - 1);
  expect(livesToEnd(ADA)).toHaveLength(1);
  jest.setSystemTime(T0 + 24 * HOUR);
  expect(livesToEnd(ADA)).toEqual([]);
  expect(files.has(FILE)).toBe(false);
});

test("a phone many sign in on keeps the last lines only", () => {
  for (let owner = 1; owner <= MAX_LIVE_ENDS + 3; owner += 1) {
    liveMade(owner, `live-${owner}`);
  }
  expect(lines()).toHaveLength(MAX_LIVE_ENDS);
  expect(lines()[0].owner).toBe(4);
});

test("a line that is not one is left out", () => {
  const good = { owner: ADA, id: "a", madeMs: T0, end: null };
  files.set(
    FILE,
    JSON.stringify([
      good,
      { ...good, id: 3 },
      { ...good, end: { kind: "finished" } },
      { ...good, end: "stopped" },
      null,
    ]),
  );
  expect(livesToEnd(ADA)).toEqual([good]);
});
