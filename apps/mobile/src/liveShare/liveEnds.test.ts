/**
 * The lives whose end the server may not have heard (TASK-592 part G1-8), in
 * a file of the phone: a line from when a live is made until the server has
 * its end, one an account, for a day; sent again only once nobody else is
 * sending it.
 */
import {
  forgetLiveEndsOf,
  LIVE_ENDS_FILE,
  liveEndAsked,
  liveEndHeard,
  liveEndNotHeard,
  liveKnown,
  liveMade,
  livesToEnd,
  liveTakenUp,
  MAX_LIVE_ENDS,
  onLiveToEnd,
  reopenLiveEnds,
} from "./liveEnds";

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const FILE = `file:///documents/${LIVE_ENDS_FILE}`;

const ADA = 7;
const BOB = 8;
const T0 = Date.parse("2026-12-26T10:00:00Z");
const HOUR = 3600 * 1000;
const LINK = "https://getmuw.app/live/#AbC";

function lines(): { owner: number; id: string }[] {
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
  liveMade(ADA, "a", null);
  expect(lines()).toEqual([
    { owner: ADA, id: "a", url: null, madeMs: T0, run: null, end: null },
  ]);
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
  liveMade(ADA, "a", null);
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
      url: null,
      madeMs: T0,
      run: null,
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
    liveMade(ADA, "a", null);
    asked.forEach((end) => liveEndAsked("a", end));
    liveEndNotHeard("a");
    expect(livesToEnd(ADA).map((live) => live.end)).toEqual([{ kind: "stopped" }]);
  }
});

test("over on the server without having been asked: it is asked to stop it, to be sure", () => {
  liveMade(ADA, "a", null);
  liveEndNotHeard("a");
  expect(livesToEnd(ADA).map((live) => live.end)).toEqual([{ kind: "stopped" }]);
});

test("the app closed in the middle: its live is to be told of when it opens again", () => {
  liveMade(ADA, "a", null);
  expect(livesToEnd(ADA)).toEqual([]);
  reopenLiveEnds();
  expect(livesToEnd(ADA)).toMatchObject([{ id: "a", end: null }]);
});

test("its link and its run are written as they are known, for when it opens again", () => {
  liveMade(BOB, "b", null);
  liveMade(ADA, "a", null);
  liveKnown("a", { run: T0 + 5000 });
  liveKnown("a", { url: LINK });
  liveKnown("not here", { url: LINK });
  reopenLiveEnds();
  expect(livesToEnd(ADA)).toMatchObject([
    { id: "a", url: LINK, run: T0 + 5000, end: null },
  ]);
  expect(livesToEnd(BOB)).toMatchObject([{ id: "b", url: null, run: null }]);
  // Taken up, it is in the hands of who sends it, until that gives up.
  liveTakenUp("a");
  expect(livesToEnd(ADA)).toEqual([]);
  liveEndNotHeard("a");
  expect(livesToEnd(ADA)).toMatchObject([{ id: "a", end: { kind: "stopped" } }]);
});

test("a new live lets go of the account's one before, and of nobody else's", () => {
  liveMade(BOB, "b", null);
  liveMade(ADA, "a", null);
  liveEndAsked("a", { kind: "stopped" });
  liveEndNotHeard("a");
  liveMade(ADA, "a2", null);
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
    liveMade(owner, id, null);
    liveEndNotHeard(id);
  }
  expect(livesToEnd(ADA).map((live) => live.id)).toEqual(["a"]);
  expect(livesToEnd(BOB).map((live) => live.id)).toEqual(["b"]);
  forgetLiveEndsOf(ADA);
  expect(lines().map((line) => line.id)).toEqual(["b"]);
  // With nobody signed in no live is made: nothing is written.
  liveMade(null, "c", null);
  expect(lines().map((line) => line.id)).toEqual(["b"]);
});

test("a day later the live is over by itself, and its line goes", () => {
  liveMade(ADA, "a", null);
  liveEndNotHeard("a");
  jest.setSystemTime(T0 + 24 * HOUR - 1);
  expect(livesToEnd(ADA)).toHaveLength(1);
  jest.setSystemTime(T0 + 24 * HOUR);
  expect(livesToEnd(ADA)).toEqual([]);
  expect(files.has(FILE)).toBe(false);
});

test("a phone many sign in on keeps the last lines only", () => {
  for (let owner = 1; owner <= MAX_LIVE_ENDS + 3; owner += 1) {
    liveMade(owner, `live-${owner}`, null);
  }
  expect(lines()).toHaveLength(MAX_LIVE_ENDS);
  expect(lines()[0].owner).toBe(4);
});

test("a line that is not one is left out", () => {
  const good = { owner: ADA, id: "a", url: LINK, madeMs: T0, run: T0, end: null };
  files.set(
    FILE,
    JSON.stringify([
      good,
      { ...good, id: 3 },
      { ...good, url: 3 },
      { ...good, run: "10:00" },
      { ...good, end: { kind: "finished" } },
      { ...good, end: "stopped" },
      null,
    ]),
  );
  expect(livesToEnd(ADA)).toEqual([good]);
});
