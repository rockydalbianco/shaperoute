import example from "@shaperoute/shared-types/fixtures/court-match-request-tennis.json";
import { COURT_GAMES_MAX, MATCH_EVENTS_MAX } from "@shaperoute/shared-types";

import {
  endTennis,
  maxSetsOf,
  newTennis,
  playedSets,
  resumeTennis,
  setIsOver,
  setsLine,
  tennisBelongsToRun,
  tennisChangeCount,
  tennisChangeGames,
  tennisCountOf,
  tennisGame,
  tennisMinuteOf,
  tennisPhaseOf,
  tennisRequest,
  tennisResultOf,
  tennisScoreOf,
  tennisTap,
  tennisUndoLast,
  type TennisSide,
  type TennisUnderWay,
  withTennisSetup,
} from "./tennisState";

// A match of tennis or padel (TASK-552 part H2a): the sets close on their
// own as the user chose (6 with two ahead, or 7), «Undo» takes back a game
// or a tap, and the request is what the API takes (court_matches.py).

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const SETUP = { format: null, side: null, team: null, opponent: null };

function started(sport: "tennis" | "padel" = "tennis"): TennisUnderWay {
  return withTennisSetup(newTennis(sport, T0), SETUP, T0 + MIN);
}

function games(match: TennisUnderWay, sides: string, fromMs: number): TennisUnderWay {
  // "u" a game to us, "t" to them, one a minute.
  return [...sides].reduce(
    (m, c, i) =>
      tennisGame(m, (c === "u" ? "us" : "them") as TennisSide, fromMs + i * MIN),
    match,
  );
}

test("before «Done» there is no set and a game does nothing", () => {
  const fresh = newTennis("tennis", T0);
  expect(tennisPhaseOf(fresh)).toEqual({ kind: "before" });
  expect(tennisGame(fresh, "us", T0)).toBe(fresh);
  const m = started();
  expect(tennisPhaseOf(m)).toEqual({ kind: "set", number: 1 });
  expect(m.sets).toEqual([{ fromMs: T0 + MIN, toMs: null, us: 0, them: 0 }]);
});

test("the setup keeps the format for tennis and the side for padel only", () => {
  const chosen = {
    format: "doubles" as const,
    side: "left_side" as const,
    team: "  A ",
    opponent: "",
  };
  const tennis = withTennisSetup(newTennis("tennis", T0), chosen, T0);
  expect(tennis.setup).toEqual({
    format: "doubles",
    side: null,
    team: "A",
    opponent: null,
  });
  const padel = withTennisSetup(newTennis("padel", T0), chosen, T0);
  expect(padel.setup).toEqual({
    format: null,
    side: "left_side",
    team: "A",
    opponent: null,
  });
});

test("a set is over at 6 with two ahead, or at 7", () => {
  expect(setIsOver(6, 4)).toBe(true);
  expect(setIsOver(6, 5)).toBe(false);
  expect(setIsOver(7, 5)).toBe(true);
  expect(setIsOver(6, 6)).toBe(false);
  expect(setIsOver(6, 7)).toBe(true);
  expect(setIsOver(5, 3)).toBe(false);
});

test("a set closes on its own and the next begins at that game", () => {
  const m = games(started(), "uuuuuu", T0 + 2 * MIN);
  expect(m.sets[0]).toEqual({ fromMs: T0 + MIN, toMs: T0 + 7 * MIN, us: 6, them: 0 });
  expect(m.sets[1]).toEqual({ fromMs: T0 + 7 * MIN, toMs: null, us: 0, them: 0 });
  expect(tennisPhaseOf(m)).toEqual({ kind: "set", number: 2 });
});

test("the tie-break is the game of the 7-6", () => {
  const m = games(started(), "uuuuutttttut" + "u", T0 + 2 * MIN);
  expect(m.sets[0]).toMatchObject({ us: 7, them: 6 });
  expect(m.sets).toHaveLength(2);
});

test("after the last set the sport has, the match is over and games stop", () => {
  const sixLove = "uuuuuu";
  const padel = games(started("padel"), sixLove.repeat(3), T0 + 2 * MIN);
  expect(padel.sets).toHaveLength(maxSetsOf("padel"));
  expect(tennisPhaseOf(padel)).toEqual({ kind: "over" });
  expect(tennisGame(padel, "us", T0 + 99 * MIN)).toBe(padel);
  const tennis = games(started(), sixLove.repeat(5), T0 + 2 * MIN);
  expect(tennis.sets).toHaveLength(5);
  expect(tennisPhaseOf(tennis).kind).toBe("over");
});

test("«Undo» takes back the last game, and a closing game opens its set again", () => {
  const five = games(started(), "uuuuu", T0 + 2 * MIN);
  const six = tennisGame(five, "us", T0 + 10 * MIN);
  expect(six.sets).toHaveLength(2);
  const back = tennisUndoLast(six);
  expect(back.sets).toEqual(five.sets);
  expect(tennisPhaseOf(back)).toEqual({ kind: "set", number: 1 });
  expect(tennisUndoLast(back).sets[0]).toMatchObject({ us: 4, them: 0 });
  // The last set of padel, closed with no set after it.
  const padel = games(started("padel"), "uuuuuu".repeat(3), T0 + 2 * MIN);
  const reopened = tennisUndoLast(padel);
  expect(reopened.sets[2]).toMatchObject({ us: 5, them: 0, toMs: null });
  expect(tennisPhaseOf(reopened)).toEqual({ kind: "set", number: 3 });
});

test("«Undo» takes back the last tap, in the order they were made", () => {
  let m = tennisTap(started(), "ace", T0 + 2 * MIN);
  m = tennisGame(m, "them", T0 + 3 * MIN);
  m = tennisTap(m, "error", T0 + 4 * MIN);
  m = tennisUndoLast(m);
  expect(m.events).toEqual([{ kind: "ace", atMs: T0 + 2 * MIN }]);
  m = tennisUndoLast(m);
  expect(m.sets[0]).toMatchObject({ us: 0, them: 0 });
  m = tennisUndoLast(m);
  expect(m.events).toEqual([]);
  expect(tennisUndoLast(m)).toBe(m);
});

test("taps are timed in a set, untimed before; at most the API's", () => {
  const before = tennisTap(newTennis("tennis", T0), "winner", T0);
  expect(before.events).toEqual([{ kind: "winner", atMs: null }]);
  let m = started();
  for (let i = 0; i < MATCH_EVENTS_MAX + 3; i += 1) {
    m = tennisTap(m, "ace", T0 + 2 * MIN);
  }
  expect(m.events).toHaveLength(MATCH_EVENTS_MAX);
  expect(tennisCountOf(m, "ace")).toBe(MATCH_EVENTS_MAX);
});

test("the summary's + / − on the games and the taps", () => {
  let m = games(started(), "uuuuuu", T0 + 2 * MIN);
  m = tennisChangeGames(m, 1, "them", 1);
  expect(m.sets[1]).toMatchObject({ us: 0, them: 1 });
  expect(m.steps).toEqual([]);
  // The row after the last adds a set without a time.
  m = tennisChangeGames(m, 2, "us", 1);
  expect(m.sets[2]).toEqual({ fromMs: null, toMs: null, us: 1, them: 0 });
  expect(tennisChangeGames(m, 4, "us", 1)).toBe(m);
  expect(tennisChangeGames(m, 0, "them", -1)).toBe(m);
  let high = m;
  for (let i = 0; i < COURT_GAMES_MAX + 2; i += 1) {
    high = tennisChangeGames(high, 0, "us", 1);
  }
  expect(high.sets[0].us).toBe(COURT_GAMES_MAX);
  // Padel adds no fourth set.
  const padel = tennisChangeGames(
    tennisChangeGames(games(started("padel"), "uuuuuu".repeat(2), T0), 2, "us", 1),
    3,
    "us",
    1,
  );
  expect(padel.sets).toHaveLength(3);
  let taps = tennisTap(started(), "ace", T0 + 2 * MIN);
  taps = tennisChangeCount(taps, "ace", 1);
  expect(taps.events).toEqual([
    { kind: "ace", atMs: T0 + 2 * MIN },
    { kind: "ace", atMs: null },
  ]);
  taps = tennisChangeCount(taps, "ace", -1);
  expect(taps.events).toEqual([{ kind: "ace", atMs: T0 + 2 * MIN }]);
  taps = tennisChangeCount(taps, "ace", -1);
  expect(taps.events).toEqual([]);
  expect(tennisChangeCount(taps, "error", -1)).toBe(taps);
});

test("the score is the finished sets won and lost; one in the middle counts for neither", () => {
  let m = games(started(), "uuuuuu" + "tttttt", T0 + 2 * MIN);
  expect(tennisScoreOf(m)).toEqual({ us: 1, them: 1 });
  expect(tennisResultOf(m)).toBe("tied");
  // Stopped at 2-1 in the third set: it counts for neither (the user,
  // 2026-12-21), shown as it is.
  m = games(m, "uut", T0 + 20 * MIN);
  expect(tennisScoreOf(m)).toEqual({ us: 1, them: 1 });
  expect(tennisResultOf(m)).toBe("tied");
  expect(setsLine(playedSets(m))).toBe("6-0 0-6 2-1");
  m = games(m, "uuuu", T0 + 40 * MIN);
  expect(tennisScoreOf(m)).toEqual({ us: 2, them: 1 });
  expect(tennisResultOf(m)).toBe("won");
  for (let i = 0; i < 5; i += 1) {
    m = tennisChangeGames(m, 2, "them", 1);
  }
  expect(setsLine(playedSets(m))).toBe("6-0 0-6 6-6");
  expect(tennisScoreOf(m)).toEqual({ us: 1, them: 1 });
});

test("the end closes the set on, «Keep running» opens it again", () => {
  const m = games(started(), "ut", T0 + 2 * MIN);
  const ended = endTennis(m, T0 + 9 * MIN);
  expect(tennisPhaseOf(ended).kind).toBe("over");
  expect(ended.sets[0].toMs).toBe(T0 + 9 * MIN);
  expect(resumeTennis(ended).sets).toEqual(m.sets);
  // A set closed by its game stays closed.
  const closed = games(started("padel"), "uuuuuu".repeat(3), T0 + 2 * MIN);
  expect(resumeTennis(endTennis(closed, T0 + 99 * MIN)).sets).toEqual(closed.sets);
});

test("a tap shows its set and minute", () => {
  const m = games(started(), "uuuuuu", T0 + 2 * MIN);
  expect(tennisMinuteOf(m, T0 + MIN)).toEqual({ set: 1, minute: 1 });
  expect(tennisMinuteOf(m, T0 + 8 * MIN + 1)).toEqual({ set: 2, minute: 2 });
  expect(tennisMinuteOf(m, null)).toBeNull();
  expect(tennisMinuteOf(m, T0)).toBeNull();
});

test("belongs to the recording it was made in", () => {
  const m = started();
  expect(tennisBelongsToRun(m, T0, T0 + 60 * MIN, T0 + 61 * MIN)).toBe(true);
  expect(tennisBelongsToRun(m, T0 + 2 * 86_400_000, T0 + 3 * 86_400_000, T0)).toBe(
    false,
  );
  expect(tennisBelongsToRun(m, null, null, T0 + 5 * MIN)).toBe(true);
});

test("the request is the example's shape: sets, score, periods, taps", () => {
  // Doubles, 6-4 3-6 7-6, as court-match-request-tennis.json.
  let m = withTennisSetup(
    newTennis("tennis", T0),
    { format: "doubles", side: null, team: "Luca / Marta", opponent: "Circolo Lago" },
    T0 + MIN,
  );
  m = tennisTap(m, "ace", T0 + 6 * MIN);
  m = games(m, "uuuutttt" + "uu", T0 + 10 * MIN); // 6-4 at 19'
  m = tennisTap(m, "double_fault", T0 + 20 * MIN);
  m = games(m, "uuutttttt", T0 + 30 * MIN); // 3-6 at 38'
  m = games(m, "uuuuuttttt" + "utu", T0 + 40 * MIN); // 7-6 at 52'
  m = tennisChangeCount(m, "error", 1);
  const runStart = T0;
  const runEnd = T0 + 60 * MIN;
  const request = tennisRequest(m, runStart, runEnd);
  expect(Object.keys(request).sort()).toEqual(
    Object.keys(example).concat("position").sort(),
  );
  expect(request.sets).toEqual(example.sets);
  expect([request.score_us, request.score_them]).toEqual([2, 1]);
  expect(request.format).toBe("doubles");
  expect(request.position).toBeNull();
  expect(request.periods).toEqual([
    { from_s: 60, to_s: 1140 },
    { from_s: 1140, to_s: 2280 },
    { from_s: 2280, to_s: 3120 },
  ]);
  expect(request.events).toEqual([
    { kind: "ace", period: 1, second: 300 },
    { kind: "double_fault", period: 2, second: 60 },
    { kind: "error", period: null, second: null },
  ]);
});

test("the request: padel's side, empty sets dropped, periods cut to the run", () => {
  let m = withTennisSetup(
    newTennis("padel", T0),
    { format: "singles", side: "right_side", team: null, opponent: null },
    T0 + MIN,
  );
  m = games(m, "uuuuuu", T0 + 2 * MIN);
  // The second set begun, no game in it: it goes neither as set nor period.
  m = tennisTap(m, "winner", T0 + 30 * MIN);
  const request = tennisRequest(m, T0 + 3 * MIN, T0 + 40 * MIN);
  expect(request.format).toBeNull();
  expect(request.position).toBe("right_side");
  expect(request.sets).toEqual([{ us: 6, them: 0 }]);
  expect(request.periods).toEqual([{ from_s: 0, to_s: 240 }]);
  expect(request.events).toEqual([{ kind: "winner", period: null, second: null }]);
  // Nothing played: no sets, 0-0.
  const none = tennisRequest(started(), T0, T0 + 10 * MIN);
  expect(none.sets).toBeNull();
  expect(none.periods).toEqual([]);
  expect([none.score_us, none.score_them]).toEqual([0, 0]);
});

test("a set added at the end goes as a set without its period", () => {
  let m = games(started(), "uuuuuu", T0 + 2 * MIN);
  m = endTennis(m, T0 + 10 * MIN);
  m = tennisChangeGames(m, 1, "them", 1);
  m = tennisChangeGames(m, 2, "us", 1);
  const request = tennisRequest(m, T0, T0 + 10 * MIN);
  expect(request.sets).toEqual([
    { us: 6, them: 0 },
    { us: 0, them: 1 },
    { us: 1, them: 0 },
  ]);
  expect(request.periods).toEqual([
    { from_s: 60, to_s: 420 },
    { from_s: 420, to_s: 600 },
  ]);
  // 0-1 and 1-0 are not finished: only the 6-0 counts.
  expect([request.score_us, request.score_them]).toEqual([1, 0]);
});
