import example from "@shaperoute/shared-types/fixtures/court-match-request-basketball.json";
import {
  COURT_FOULS_MAX,
  COURT_RULES,
  COURT_SCORE_MAX,
  MATCH_EVENTS_MAX,
} from "@shaperoute/shared-types";

import {
  BASKET_KINDS,
  BASKET_POSITIONS,
  basketBelongsToRun,
  basketCanAdd,
  basketChangeCount,
  basketCountOf,
  basketMinuteOf,
  basketPhaseOf,
  basketPointsOf,
  basketRequest,
  basketResultOf,
  basketSetScore,
  basketTap,
  type BasketUnderWay,
  basketUndoLast,
  basketWhistle,
  endBasket,
  newBasket,
  resumeBasket,
  withBasketSetup,
} from "./basketState";

// A basketball match as it goes (TASK-552 part D2a, ADR-0436): the four
// quarters, the six taps with their minute, the summary's + / −, and the
// body PUT /me/court-matches/{key} takes, inside the API's limits
// (court_matches.py).

const T0 = 1_800_000_000_000;
const MIN = 60_000;

/** Four quarters of ten minutes from 1', two minutes between them. */
function played(): BasketUnderWay {
  let m = withBasketSetup(newBasket(T0), {
    team: " Bar Sport ",
    opponent: "Real Stazione",
    position: "point_guard",
  });
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const from = T0 + MIN + quarter * 12 * MIN;
    m = basketWhistle(m, from);
    if (quarter === 0) {
      m = basketTap(m, "two", from + 2 * MIN);
      m = basketTap(m, "rebound", from + 3 * MIN + 20_000);
    }
    if (quarter === 1) {
      m = basketTap(m, "foul", from + 100_000);
      m = basketTap(m, "three", from + 5 * MIN);
    }
    m = basketWhistle(m, from + 10 * MIN);
  }
  return m;
}

const RUN_END = T0 + 60 * MIN;

test("the sport's kinds and positions are the contract's", () => {
  expect(BASKET_KINDS).toEqual(COURT_RULES.basketball.kinds);
  expect(BASKET_POSITIONS).toEqual([
    "point_guard",
    "shooting_guard",
    "small_forward",
    "power_forward",
    "center",
  ]);
});

test("the whistle goes through four quarters and their pauses, then nothing", () => {
  let m = newBasket(T0);
  expect(basketPhaseOf(m)).toEqual({ kind: "before" });
  const seen: string[] = [];
  for (let i = 1; i <= 9; i += 1) {
    m = basketWhistle(m, T0 + i * MIN);
    const phase = basketPhaseOf(m);
    seen.push(
      phase.kind === "quarter"
        ? `q${phase.number}`
        : phase.kind === "pause"
          ? `p${phase.after}`
          : phase.kind,
    );
  }
  expect(seen).toEqual(["q1", "p1", "q2", "p2", "q3", "p3", "q4", "over", "over"]);
  expect(m.quarters).toHaveLength(4);
});

test("a quarter never begins before the one before ended, nor ends before it began", () => {
  let m = basketWhistle(newBasket(T0), T0 + 5 * MIN);
  m = basketWhistle(m, T0 + 4 * MIN);
  expect(m.quarters[0]).toEqual({ fromMs: T0 + 5 * MIN, toMs: T0 + 5 * MIN });
  m = basketWhistle(m, T0 + MIN);
  expect(m.quarters[1].fromMs).toBe(T0 + 5 * MIN);
});

test("the setup keeps clean names and a position of the five", () => {
  const m = played();
  expect(m.set).toBe(true);
  expect(m.setup).toEqual({
    team: "Bar Sport",
    opponent: "Real Stazione",
    position: "point_guard",
  });
  const odd = withBasketSetup(newBasket(T0), {
    team: "   ",
    opponent: null,
    position: "goalkeeper" as never,
  });
  expect(odd.setup).toEqual({ team: null, opponent: null, position: null });
});

test("a tap in a quarter has its time, one in a pause has none", () => {
  let m = basketWhistle(newBasket(T0), T0 + MIN);
  m = basketTap(m, "assist", T0 + 2 * MIN);
  m = basketWhistle(m, T0 + 11 * MIN);
  m = basketTap(m, "rebound", T0 + 12 * MIN);
  expect(m.events).toEqual([
    { kind: "assist", atMs: T0 + 2 * MIN },
    { kind: "rebound", atMs: null },
  ]);
});

test("the minute is the one of its quarter, the first minute is 1", () => {
  const m = played();
  expect(basketMinuteOf(m, m.events[0].atMs)).toEqual({ quarter: 1, minute: 3 });
  expect(basketMinuteOf(m, m.events[3].atMs)).toEqual({ quarter: 2, minute: 6 });
  expect(basketMinuteOf(m, T0 + MIN)).toEqual({ quarter: 1, minute: 1 });
  // In a pause, before the whistle, without a time.
  expect(basketMinuteOf(m, T0 + 11 * MIN + 30_000)).toBeNull();
  expect(basketMinuteOf(m, T0)).toBeNull();
  expect(basketMinuteOf(m, null)).toBeNull();
});

test("the player's points raise «Us», and go back with the tap", () => {
  let m = basketWhistle(newBasket(T0), T0);
  m = basketTap(m, "two", T0 + 1);
  m = basketTap(m, "three", T0 + 2);
  m = basketTap(m, "free_throw", T0 + 3);
  m = basketTap(m, "rebound", T0 + 4);
  expect([basketPointsOf(m), m.scoreUs, m.raisedUs]).toEqual([6, 6, 6]);
  m = basketUndoLast(m);
  expect([m.events.length, m.scoreUs]).toEqual([3, 6]);
  m = basketUndoLast(m);
  expect([basketPointsOf(m), m.scoreUs, m.raisedUs]).toEqual([5, 5, 5]);
  m = basketChangeCount(m, "three", -1);
  expect([basketPointsOf(m), m.scoreUs, m.raisedUs]).toEqual([2, 2, 2]);
  expect(basketUndoLast(basketUndoLast(m)).scoreUs).toBe(0);
});

test("a score written by hand stays when a tap goes, never under the points", () => {
  let m = basketTap(newBasket(T0), "two", T0);
  m = basketSetScore(m, "us", 58);
  m = basketSetScore(m, "them", 52);
  expect([m.scoreUs, m.scoreThem, m.raisedUs]).toEqual([58, 52, 0]);
  expect(basketResultOf(m)).toBe("won");
  m = basketUndoLast(m);
  expect(m.scoreUs).toBe(58);
  // «Us» cannot go under what the player scored, nor a score past the most.
  m = basketTap(m, "three", T0);
  expect(basketSetScore(m, "us", 1).scoreUs).toBe(3);
  expect(basketSetScore(m, "them", -4).scoreThem).toBe(0);
  expect(basketSetScore(m, "them", 999).scoreThem).toBe(COURT_SCORE_MAX);
  expect(basketSetScore(m, "them", 60.4).scoreThem).toBe(60);
  expect(basketSetScore(m, "us", Number.NaN)).toBe(m);
  expect(basketResultOf(basketSetScore(m, "them", 60))).toBe("lost");
  expect(basketResultOf(basketSetScore(m, "them", 58))).toBe("tied");
});

test("a point the tap raised over a hand-written score goes back alone", () => {
  // 10 written by hand, then baskets up to 12: only the 2 raised go back.
  let m = basketSetScore(newBasket(T0), "us", 10);
  for (let i = 0; i < 4; i += 1) {
    m = basketTap(m, "three", T0);
  }
  expect([m.scoreUs, m.raisedUs]).toEqual([12, 2]);
  m = basketUndoLast(m);
  expect([m.scoreUs, m.raisedUs]).toEqual([10, 0]);
  m = basketUndoLast(m);
  expect(m.scoreUs).toBe(10);
});

test("the summary's + adds without a time; − takes an untimed one first", () => {
  let m = basketWhistle(newBasket(T0), T0);
  m = basketTap(m, "assist", T0 + MIN);
  m = basketChangeCount(m, "assist", 1);
  expect(basketCountOf(m, "assist")).toBe(2);
  m = basketChangeCount(m, "assist", -1);
  expect(m.events).toEqual([{ kind: "assist", atMs: T0 + MIN }]);
  m = basketChangeCount(m, "assist", -1);
  expect(m.events).toEqual([]);
  expect(basketChangeCount(m, "assist", -1)).toBe(m);
});

test("no more fouls, points or taps than the API takes", () => {
  let m = newBasket(T0);
  for (let i = 0; i < COURT_FOULS_MAX + 2; i += 1) {
    m = basketTap(m, "foul", T0);
  }
  expect(basketCountOf(m, "foul")).toBe(COURT_FOULS_MAX);
  expect(basketCanAdd(m, "foul")).toBe(false);
  expect(basketChangeCount(m, "foul", 1)).toBe(m);

  let high = newBasket(T0);
  for (let i = 0; i < 83; i += 1) {
    high = basketTap(high, "three", T0);
  }
  expect(basketPointsOf(high)).toBe(249);
  expect(basketCanAdd(high, "three")).toBe(false);
  expect(basketCanAdd(high, "two")).toBe(false);
  expect(basketCanAdd(high, "free_throw")).toBe(true);
  expect(basketTap(high, "two", T0)).toBe(high);

  let many = newBasket(T0);
  for (let i = 0; i < MATCH_EVENTS_MAX + 5; i += 1) {
    many = basketTap(many, "rebound", T0);
  }
  expect(many.events).toHaveLength(MATCH_EVENTS_MAX);
  expect(basketCanAdd(many, "assist")).toBe(false);
});

test("the end of the recording closes the quarter on; «Keep running» opens it again", () => {
  let m = basketWhistle(newBasket(T0), T0 + MIN);
  m = endBasket(m, T0 + 8 * MIN);
  expect(m.quarters[0].toMs).toBe(T0 + 8 * MIN);
  expect([m.endedMs, m.closedAtEnd]).toEqual([T0 + 8 * MIN, true]);
  m = resumeBasket(m);
  expect(m.quarters[0].toMs).toBeNull();
  expect([m.endedMs, m.closedAtEnd]).toEqual([null, false]);
  // Ended in a pause: nothing to open again.
  const paused = endBasket(basketWhistle(m, T0 + 9 * MIN), T0 + 10 * MIN);
  expect(paused.closedAtEnd).toBe(false);
  expect(resumeBasket(paused).quarters[0].toMs).toBe(T0 + 9 * MIN);
});

test("a match belongs to the recording it began with", () => {
  const m = newBasket(T0);
  expect(basketBelongsToRun(m, null, null, T0 + MIN)).toBe(true);
  expect(basketBelongsToRun(m, null, null, T0 + 6 * MIN)).toBe(false);
  expect(basketBelongsToRun(m, T0 + 2 * MIN, T0 + 50 * MIN, T0)).toBe(true);
  expect(basketBelongsToRun(m, T0 + 10 * MIN, T0 + 50 * MIN, T0)).toBe(false);
  expect(basketBelongsToRun(m, T0 - 50 * MIN, T0 - MIN, T0)).toBe(false);
  expect(basketBelongsToRun(endBasket(m, T0 + 1), null, null, T0 + 2)).toBe(false);
});

test("the request is the contract's example", () => {
  // The run began at the sheet; the example's quarters and taps.
  let m = withBasketSetup(newBasket(T0), {
    team: example.team,
    opponent: example.opponent,
    position: "point_guard",
  });
  example.periods.forEach((period, index) => {
    m = basketWhistle(m, T0 + period.from_s * 1000);
    for (const event of example.events) {
      if (event.period === index + 1) {
        m = basketTap(
          m,
          event.kind as (typeof BASKET_KINDS)[number],
          T0 + (period.from_s + (event.second ?? 0)) * 1000,
        );
      }
    }
    m = basketWhistle(m, T0 + period.to_s * 1000);
  });
  m = endBasket(m, T0 + 3500_000);
  m = basketChangeCount(m, "two", 1);
  m = basketSetScore(basketSetScore(m, "us", 58), "them", 52);
  expect(basketRequest(m, T0, T0 + 3500_000)).toEqual(example);
});

test("the request cuts the quarters to the run and drops a time outside them", () => {
  const m = played();
  // The run's first fix came 3 minutes in, its last in the fourth quarter.
  const first = T0 + 3 * MIN;
  const last = T0 + 40 * MIN;
  const request = basketRequest(m, first, last);
  expect(request.periods).toEqual([
    { from_s: 0, to_s: 480 },
    { from_s: 600, to_s: 1200 },
    { from_s: 1320, to_s: 1920 },
    { from_s: 2040, to_s: 2220 },
  ]);
  // The first quarter lost 3 minutes to the first fix: its taps go without
  // a time, which would be 3 minutes early (TASK-700). They still count.
  expect(request.events).toEqual([
    { kind: "two", period: null, second: null },
    { kind: "rebound", period: null, second: null },
    { kind: "foul", period: 2, second: 100 },
    { kind: "three", period: 2, second: 300 },
  ]);
  expect([request.score_us, request.score_them]).toEqual([5, 0]);
  // A run that ended before the match began: no quarter, no time.
  const early = basketRequest(m, T0 - 10 * MIN, T0);
  expect(early.periods).toEqual([]);
  expect((early.events ?? []).map((e) => [e.period, e.second])).toEqual(
    m.events.map(() => [null, null]),
  );
});

test("the request stays inside what the API takes", () => {
  // A quarter left on for three hours, a score lowered under the points.
  let m = basketWhistle(newBasket(T0), T0);
  m = basketTap(m, "three", T0 + 2 * 3600_000);
  const request = basketRequest({ ...m, scoreUs: 0 }, T0, T0 + 3 * 3600_000);
  const { maxPeriodS } = COURT_RULES.basketball;
  expect(request.periods).toEqual([{ from_s: 0, to_s: maxPeriodS }]);
  expect(request.events).toEqual([{ kind: "three", period: null, second: null }]);
  expect(request.score_us).toBe(3);
  for (const event of basketRequest(played(), T0, RUN_END).events ?? []) {
    expect(event.period).not.toBeNull();
  }
});
