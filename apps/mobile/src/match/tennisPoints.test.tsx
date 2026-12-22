/**
 * The points of tennis and padel (TASK-552 part N, the user's «i punti si
 * segnano a 15 30 45» and «Vantaggi» of 2026-12-23): one touch one point,
 * 15, 30, 40 and the game, the advantage, the tie-break at 6-6, «Undo» back
 * to the points before, and none of it to the API.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { emptyTrack } from "../navigation/trackRecorder";
import { TennisBoard, TennisLive } from "./TennisLive";
import {
  endTennis,
  isTieBreak,
  newTennis,
  resumeTennis,
  tennisChangeGames,
  tennisGame,
  tennisPhaseOf,
  tennisPoint,
  tennisPointOf,
  tennisPointsOf,
  tennisRequest,
  type TennisSport,
  tennisTap,
  type TennisUnderWay,
  tennisUndoLast,
  withTennisSetup,
} from "./tennisState";
import { isTennisUnderWay, loadTennisMatch } from "./tennisStore";

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const SETUP = { format: null, side: null, team: null, opponent: null };

function started(sport: TennisSport = "tennis"): TennisUnderWay {
  return withTennisSetup(newTennis(sport, T0), SETUP, T0);
}

/** "u" a point to us, "t" to them. */
function points(match: TennisUnderWay, sides: string): TennisUnderWay {
  return [...sides].reduce(
    (m, c) => tennisPoint(m, c === "u" ? "us" : "them", T0 + MIN),
    match,
  );
}

function games(match: TennisUnderWay, sides: string): TennisUnderWay {
  return points(match, [...sides].map((c) => c.repeat(4)).join(""));
}

const said = (m: TennisUnderWay) => [tennisPointOf(m, "us"), tennisPointOf(m, "them")];
const setOf = (m: TennisUnderWay, i = 0) => [m.sets[i].us, m.sets[i].them];

describe.each(["tennis", "padel"] as const)("%s", (sport) => {
  test("15, 30, 40 and the game", () => {
    const m = started(sport);
    expect(said(m)).toEqual([0, 0]);
    expect(said(points(m, "u"))).toEqual([15, 0]);
    expect(said(points(m, "uut"))).toEqual([30, 15]);
    expect(said(points(m, "uuutt"))).toEqual([40, 30]);
    const won = points(m, "uuuttu");
    expect(said(won)).toEqual([0, 0]);
    expect(won.points).toBeUndefined();
    expect(setOf(won)).toEqual([1, 0]);
  });

  test("from 40 all: the advantage, back to 40 all, and two in a row win", () => {
    const all = points(started(sport), "uuuttt");
    expect(said(all)).toEqual([40, 40]);
    expect(setOf(all)).toEqual([0, 0]);
    expect(said(points(all, "u"))).toEqual(["advantage", 40]);
    expect(said(points(all, "ut"))).toEqual([40, 40]);
    expect(said(points(all, "utt"))).toEqual([40, "advantage"]);
    expect(setOf(points(all, "uttt"))).toEqual([0, 1]);
  });

  test("at 6-6 the tie-break, one by one to 7 with two ahead", () => {
    const six = games(started(sport), "utututututut");
    expect(setOf(six)).toEqual([6, 6]);
    expect(isTieBreak(six)).toBe(true);
    expect(said(points(six, "uuuut"))).toEqual([4, 1]);
    const close = points(six, "uuuuuuttttttu");
    expect(said(close)).toEqual([7, 6]);
    expect(setOf(close)).toEqual([6, 6]);
    const won = points(close, "u");
    expect(setOf(won)).toEqual([7, 6]);
    expect(tennisPhaseOf(won)).toEqual({ kind: "set", number: 2 });
    expect(isTieBreak(won)).toBe(false);
    // The point that closed the set, taken back.
    const back = tennisUndoLast(won);
    expect(back).toEqual(close);
  });
});

test("«Undo» takes back each point, over games, sets and taps", () => {
  const sides = "uuutttututttuuuuuuuuuuuuuuuuuuuuuuuutt";
  const states: TennisUnderWay[] = [started()];
  for (const [i, c] of [...sides].entries()) {
    const last = states[states.length - 1];
    states.push(i === 9 ? tennisTap(last, "ace", T0 + MIN) : points(last, c));
  }
  expect(states[states.length - 1].sets.length).toBeGreaterThan(1);
  for (let i = states.length - 1; i > 0; i -= 1) {
    expect(tennisUndoLast(states[i])).toEqual(states[i - 1]);
  }
  expect(tennisUndoLast(states[0])).toBe(states[0]);
});

test("a set closed at 7-5 opens again with «Undo», at the points before", () => {
  const before = points(games(started(), "utututututu"), "uuut");
  expect(setOf(before)).toEqual([6, 5]);
  const won = points(before, "u");
  expect(setOf(won)).toEqual([7, 5]);
  expect(tennisPhaseOf(won)).toEqual({ kind: "set", number: 2 });
  const back = tennisUndoLast(won);
  expect(back).toEqual(before);
  expect(tennisPhaseOf(back)).toEqual({ kind: "set", number: 1 });
  expect(said(back)).toEqual([40, 15]);
});

test("nothing before «Done» nor after the last set", () => {
  const fresh = newTennis("tennis", T0);
  expect(tennisPoint(fresh, "us", T0)).toBe(fresh);
  const over = games(started("padel"), "u".repeat(60));
  expect(tennisPhaseOf(over)).toEqual({ kind: "over" });
  expect(tennisPoint(over, "us", T0)).toBe(over);
});

test("the game left in the middle counts for nobody and stays on the phone", () => {
  const m = points(games(started(), "uut"), "uuu");
  const request = tennisRequest(m, T0, T0 + 10 * MIN);
  expect(request.sets).toEqual([{ us: 2, them: 1 }]);
  expect(JSON.stringify(request)).not.toContain("points");
  // «Keep running» finds it again; a game put right by hand lets it go.
  const ended = endTennis(m, T0 + 10 * MIN);
  expect(said(resumeTennis(ended))).toEqual([40, 0]);
  expect(tennisPointsOf(tennisChangeGames(ended, 0, "us", 1))).toEqual({
    us: 0,
    them: 0,
  });
});

test("a whole game from the watch: the points begin again, «Undo» finds them", () => {
  const m = points(started(), "ut");
  const won = tennisGame(m, "them", T0 + MIN);
  expect(setOf(won)).toEqual([0, 1]);
  expect(said(won)).toEqual([0, 0]);
  expect(tennisUndoLast(won)).toEqual(m);
});

test("the file: a match of before opens at 0-0, the points are read back", () => {
  const before = {
    ...started(),
    sets: [{ fromMs: T0, toMs: null, us: 3, them: 2 }],
    steps: [{ kind: "game", side: "us", closed: false }, { kind: "tap" }],
  } as TennisUnderWay;
  expect(isTennisUnderWay(before)).toBe(true);
  expect(said(before)).toEqual([0, 0]);
  expect(setOf(games(before, "u"))).toEqual([4, 2]);
  const now = points(started(), "uuuuut");
  expect(isTennisUnderWay(JSON.parse(JSON.stringify(now)))).toBe(true);
  expect(isTennisUnderWay({ ...now, points: { us: "15", them: 0 } })).toBe(false);
  expect(isTennisUnderWay({ ...now, points: null })).toBe(false);
  expect(isTennisUnderWay({ ...now, steps: [{ kind: "point" }] })).toBe(false);
});

test("on the screen: the points big and read aloud, the games above", async () => {
  const show = (match: TennisUnderWay) => (
    <TennisBoard match={match} update={() => {}} now={() => T0 + MIN} />
  );
  const board = await render(show(points(games(started(), "uut"), "uut")));
  expect(screen.getByLabelText("Us: 30")).toBeOnTheScreen();
  expect(screen.getByLabelText("Them: 15")).toBeOnTheScreen();
  expect(screen.getByTestId("tennis-sets")).toHaveTextContent("2-1");
  await board.rerender(show(points(started(), "uuutttt")));
  expect(screen.getByLabelText("Them: Advantage")).toBeOnTheScreen();
  expect(screen.getByLabelText("Us: 40")).toBeOnTheScreen();
  await board.rerender(show(points(games(started(), "utututututut"), "u")));
  expect(screen.getByTestId("tennis-status")).toHaveTextContent(
    "Set 1 · Tie-break · 2'",
  );
  expect(screen.getByLabelText("Us: 1")).toBeOnTheScreen();
});

test("one touch gives one point", async () => {
  const update = jest.fn();
  const match = started("padel");
  await render(<TennisBoard match={match} update={update} now={() => T0} />);
  await fireEvent.press(screen.getByTestId("tennis-point-us"));
  expect(update).toHaveBeenCalledTimes(1);
  expect(said(update.mock.calls[0][0](match))).toEqual([15, 0]);
});

test("fifty quick touches: none is lost, and «Undo» takes back all fifty", async () => {
  await render(<TennisLive sport="tennis" track={emptyTrack()} now={() => T0} />);
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  const us = screen.getByTestId("tennis-point-us");
  // All in one go, before the screen draws again.
  await act(async () => {
    for (let i = 0; i < 50; i += 1) {
      us.props.onClick({ stopPropagation: () => {} });
    }
  });
  // 50 points to love: 12 games (6-0 6-0) and 30-0 in the third set.
  expect(screen.getByTestId("tennis-sets")).toHaveTextContent("6-0 6-0 0-0");
  expect(screen.getByLabelText("Us: 30")).toBeOnTheScreen();
  expect(loadTennisMatch()?.steps).toHaveLength(50);
  for (let i = 0; i < 50; i += 1) {
    await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
  }
  expect(screen.getByLabelText("Us: 0")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  expect(loadTennisMatch()?.sets).toHaveLength(1);
});
