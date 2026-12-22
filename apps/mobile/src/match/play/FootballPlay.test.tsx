/**
 * The playing screen of football and five-a-side (TASK-552 part N2): the
 * goals of the two teams as they come, a goal of the player's that is one
 * for «Us» once, «Undo» in the order of the touches, the halves and their
 * minute; the end written already and still to change; what goes to the
 * API as before; a match kept before opens with all it had.
 */
import type { MatchSport } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../../account/currentOwner";
import type { Track } from "../../navigation/trackRecorder";
import { FreeRunCard } from "../../screens/FreeRunScreen";
import type { Sport } from "../../settings/sport";
import { START_MS, trackOf } from "../../water/fakeTrack";
import { IndoorMatchScreen } from "../IndoorMatchScreen";
import { MatchEnd } from "../MatchEnd";
import {
  changeScore,
  endMatch,
  leastScore,
  matchRequest,
  type MatchUnderWay,
  newMatch,
  playTap,
  playTeamGoal,
  playUndo,
  playWhistle,
  resumeMatch,
  tap,
  undoLast,
  whistle,
  withSetup,
} from "../matchState";
import { loadMatch, saveMatch } from "../matchStore";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
let mockPlayOn = true;
jest.mock("./courtPlayOn", () => ({ courtPlayOn: () => mockPlayOn }));
let mockSport: Sport = "football";
jest.mock("../../settings/useSport", () => ({ useSport: () => mockSport }));
jest.mock("../../watch/useWatch", () => ({ useWatch: () => null }));
jest.mock("expo-file-system", () => jest.requireActual("../memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const MIN = 60_000;
const SETUP = { format: null, team: null, opponent: null, position: null };
const track: Track = trackOf([{ mps: 1, seconds: 60 }]);
const at = (minutes: number) => START_MS + minutes * MIN;

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
  mockPlayOn = true;
  mockSport = "football";
});

function match(sport: MatchSport = "football"): MatchUnderWay {
  return withSetup(newMatch(sport, START_MS), SETUP);
}

const score = (m: MatchUnderWay) => [m.scoreUs, m.scoreThem];

function card() {
  return <FreeRunCard running track={track} onStop={jest.fn()} />;
}

test("a goal of mine is one for «Us» once, also when the team had scored", () => {
  let m = playWhistle(match(), at(1));
  m = playTeamGoal(playTeamGoal(m, "us"), "them");
  m = playTap(m, "goal", at(3));
  expect(score(m)).toEqual([2, 1]);
  expect(leastScore(m)).toBe(1);
  // «Undo» takes the tap and its goal together, then the goals before.
  m = playUndo(m);
  expect(score(m)).toEqual([1, 1]);
  expect(m.events).toEqual([]);
  m = playUndo(m);
  expect(score(m)).toEqual([1, 0]);
  m = playUndo(m);
  expect(score(m)).toEqual([0, 0]);
  // Then the whistle itself, and nothing is left.
  m = playUndo(m);
  expect(m.halves).toEqual([]);
  expect(playUndo(m)).toBe(m);
});

test("«Undo» takes back a whistle by mistake: the half goes on as it was", () => {
  const first = playTeamGoal(playWhistle(match(), at(1)), "us");
  const closed = playWhistle(first, at(20));
  expect(playUndo(closed).halves).toEqual(first.halves);
  expect(score(playUndo(closed))).toEqual([1, 0]);
  // The second half just begun goes back to half-time, then to the first.
  const second = playWhistle(closed, at(30));
  const back = playUndo(second);
  expect(back.halves).toEqual(closed.halves);
  expect(back.marks).toEqual([]);
  expect(playUndo(back).halves).toEqual(first.halves);
  // A goal in it comes back before its whistle does.
  const scored = playUndo(playTeamGoal(second, "them"));
  expect(score(scored)).toEqual([1, 0]);
  expect(scored.halves).toEqual(second.halves);
});

test("cards and assists as before: an assist to a goal counted adds none", () => {
  let m = playWhistle(match(), at(1));
  m = playTeamGoal(playTap(m, "goal", at(2)), "us");
  m = playTap(m, "assist", at(3));
  expect(score(m)).toEqual([2, 0]);
  // Taking it back takes no goal with it.
  expect(score(playUndo(m))).toEqual([2, 0]);
  m = playTap(playTap(m, "yellow", at(4)), "red", at(5));
  expect(playTap(m, "red", at(6))).toBe(m);
  expect(score(m)).toEqual([2, 0]);
});

test("my goals are never more than «Us», whatever is taken back", () => {
  let m = playWhistle(match(), at(1));
  const steps = [
    (x: MatchUnderWay) => playTap(x, "goal", at(2)),
    (x: MatchUnderWay) => playTeamGoal(x, "us"),
    (x: MatchUnderWay) => playTap(x, "assist", at(2)),
    (x: MatchUnderWay) => playTeamGoal(x, "them"),
    playUndo,
  ];
  // A walk through every order, the same each time.
  let seed = 7;
  for (let i = 0; i < 400; i += 1) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    m = steps[seed % steps.length](m);
    expect(m.scoreUs).toBeGreaterThanOrEqual(leastScore(m));
    expect(m.scoreThem).toBeGreaterThanOrEqual(0);
  }
  for (let i = 0; i < 400; i += 1) {
    m = playUndo(m);
  }
  expect(score(m)).toEqual([0, 0]);
});

test("a score written by hand at the end is no tap's to take back", () => {
  let m = playTap(playWhistle(match(), at(1)), "goal", at(2));
  m = resumeMatch(changeScore(endMatch(m, at(5)), "us", 1));
  expect(score(playUndo(m))).toEqual([2, 0]);
});

test("the API gets what it got: the score, the player's taps, no field more", () => {
  const plain = tap(whistle(match(), at(1)), "goal", at(3));
  const played = playTap(playWhistle(match(), at(1)), "goal", at(3));
  expect(matchRequest(played, START_MS, at(10))).toEqual(
    matchRequest(plain, START_MS, at(10)),
  );
  const more = matchRequest(playTeamGoal(played, "them"), START_MS, at(10));
  expect(Object.keys(more)).toEqual(Object.keys(matchRequest(plain, START_MS, at(10))));
  expect(more).toMatchObject({ score_us: 1, score_them: 1 });
  expect(more.events).toHaveLength(1);
});

test("a match kept before opens with all it had, and «Undo» still works", async () => {
  // As the app without the playing screen left it.
  const old = tap(whistle(match(), at(0)), "goal", START_MS + 1000);
  expect(old).not.toHaveProperty("teamPoints");
  expect(old.events[0]).not.toHaveProperty("raised");
  saveMatch(old);
  await render(card());
  expect(screen.getByLabelText("Us: 1")).toBeOnTheScreen();
  expect(screen.getByLabelText("My goal: 1")).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText("Them: 0"));
  await fireEvent.press(screen.getByLabelText("Undo"));
  await fireEvent.press(screen.getByLabelText("Undo"));
  expect(loadMatch()).toMatchObject({ scoreUs: 0, scoreThem: 0, events: [] });
});

test("the file keeps the goals; one that is broken is not opened", () => {
  let m = playTeamGoal(playTap(playWhistle(match(), at(1)), "goal", at(2)), "them");
  m = playWhistle(playWhistle(m, at(20)), at(30));
  saveMatch(m);
  expect(loadMatch()).toEqual(m);
  expect(m.marks).toEqual([{ us: 1, them: 1, taps: 2 }]);
  saveMatch({ ...m, teamPoints: [{ side: "us", value: -1, after: 0 }] });
  expect(loadMatch()).toBeNull();
});

test.each(["football", "futsal"] as const)(
  "%s: the halves, their minute and the goals on the screen",
  async (sport) => {
    mockSport = sport;
    jest.useFakeTimers({ now: at(1) });
    saveMatch(match(sport));
    await render(card());
    expect(screen.queryByTestId("run-card")).toBeNull();
    // Before the whistle nothing counts: it is the one thing to touch.
    expect(screen.getByLabelText("Us: 0")).toBeDisabled();
    expect(screen.getByLabelText("My goal: 0")).toBeDisabled();
    await fireEvent.press(screen.getByLabelText("1st half"));
    jest.setSystemTime(at(18));
    await fireEvent.press(screen.getByLabelText("Them: 0"));
    await fireEvent.press(screen.getByLabelText("My goal: 0"));
    expect(screen.getByTestId("play-games")).toHaveTextContent("18'");
    expect(screen.getByTestId("play-sets")).toHaveTextContent("1st half");
    expect(screen.getByLabelText("Us: 1")).toBeOnTheScreen();
    jest.setSystemTime(at(26));
    await fireEvent.press(screen.getByLabelText("Half-time"));
    expect(screen.getByTestId("play-games")).toHaveTextContent("Half-time");
    expect(screen.getByTestId("play-sets")).toHaveTextContent("1st half 1–1");
    expect(screen.getByLabelText("Us: 1")).toBeDisabled();
    expect(screen.getByLabelText("Undo")).toBeEnabled();
    // The second half goes on from the minutes of the first, the break out.
    jest.setSystemTime(at(40));
    await fireEvent.press(screen.getByLabelText("2nd half"));
    jest.setSystemTime(at(42));
    await fireEvent.press(screen.getByLabelText("Us: 1"));
    expect(screen.getByTestId("play-games")).toHaveTextContent("28'");
    expect(screen.getByTestId("play-sets")).toHaveTextContent("2nd half 1st half 1–1");
    // The recording's «Stop» ends it: no whistle more.
    expect(screen.queryByLabelText("Half-time")).toBeNull();
    expect(loadMatch()).toMatchObject({ scoreUs: 2, scoreThem: 1 });
    jest.useRealTimers();
  },
);

test("the end has the goals counted, still to change; with none, the form of before", async () => {
  const end = () => (
    <MatchEnd
      run={{ id: 1, track, route: null, status: "stopped" } as never}
      activity="football"
      onDone={jest.fn()}
      now={() => at(2)}
    />
  );
  saveMatch(playTeamGoal(playTap(playWhistle(match(), at(0)), "goal", at(0)), "them"));
  const view = await render(end());
  expect(screen.getByLabelText("Us: 1")).toBeOnTheScreen();
  expect(screen.getByLabelText("Them: 1")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Them +" }));
  expect(screen.getByLabelText("Them: 2")).toBeOnTheScreen();
  await view.unmount();
  saveMatch(playWhistle(match(), at(0)));
  await render(end());
  expect(screen.getByLabelText("Us: 0")).toBeOnTheScreen();
  expect(screen.getByLabelText("Them: 0")).toBeOnTheScreen();
});

test("indoors the same screen; with the switch off, the cards of before", async () => {
  const indoor = { key: "k", match: playWhistle(match("futsal"), at(0)) } as never;
  const view = await render(<IndoorMatchScreen indoor={indoor} nowMs={at(3)} />);
  expect(screen.getByTestId("play-time")).toHaveTextContent("3:00");
  expect(screen.getByLabelText("My goal: 0")).toBeOnTheScreen();
  await view.unmount();
  mockPlayOn = false;
  const off = await render(<IndoorMatchScreen indoor={indoor} nowMs={at(3)} />);
  expect(screen.getByTestId("indoor-match")).toBeOnTheScreen();
  await off.unmount();
  saveMatch(match());
  await render(card());
  expect(screen.getByTestId("run-card")).toBeOnTheScreen();
  expect(screen.getByTestId("match-live")).toBeOnTheScreen();
});

test("the card's own tap and undo are as they were", () => {
  let m = whistle(match(), at(1));
  m = tap(tap(m, "goal", at(2)), "assist", at(3));
  expect(score(m)).toEqual([2, 0]);
  expect(score(undoLast(m))).toEqual([1, 0]);
});

test("a card of the break is given as the half begins, or at the end by hand", async () => {
  jest.useFakeTimers({ now: at(1) });
  saveMatch(playWhistle(playWhistle(match(), at(0)), at(0.5)));
  const view = await render(card());
  expect(screen.getByLabelText("Yellow card: 0")).toBeDisabled();
  await fireEvent.press(screen.getByLabelText("2nd half"));
  await fireEvent.press(screen.getByLabelText("Yellow card: 0"));
  expect(screen.getByLabelText("Yellow card: 1")).toBeOnTheScreen();
  await view.unmount();
  jest.useRealTimers();
  // Never marked while it was played: the end takes it all the same.
  saveMatch(playWhistle(match(), at(0)));
  await render(
    <MatchEnd
      run={{ id: 1, track, route: null, status: "stopped" } as never}
      activity="football"
      onDone={jest.fn()}
      now={() => at(2)}
    />,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Red card +" }));
  await fireEvent.press(screen.getByRole("button", { name: "Goal +" }));
  expect(loadMatch()).toMatchObject({ scoreUs: 1 });
  expect(loadMatch()?.events.map((event) => event.kind)).toEqual(["red", "goal"]);
});
