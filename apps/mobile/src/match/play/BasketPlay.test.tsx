/**
 * The playing screen of basketball (TASK-552 part N3): +1, +2 and +3 to
 * each team, the player's own points that are for «Us» too, «Undo» in the
 * order of the touches, the four quarters with their minute and their
 * score; the end written already; what goes to the API as before; a match
 * kept before opens with all it had.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setCurrentOwner } from "../../account/currentOwner";
import type { Track } from "../../navigation/trackRecorder";
import { FreeRunCard } from "../../screens/FreeRunScreen";
import { START_MS, trackOf } from "../../water/fakeTrack";
import { BasketEnd } from "../BasketEnd";
import {
  basketPlayTap,
  basketPlayUndo,
  basketPlayWhistle,
  basketPointsOf,
  basketRequest,
  basketSetScore,
  basketTap,
  basketTeamPoints,
  type BasketUnderWay,
  basketWhistle,
  endBasket,
  newBasket,
  resumeBasket,
  withBasketSetup,
} from "../basketState";
import { CourtIndoorScreen } from "../CourtIndoorScreen";
import { loadCourtMatch, saveCourtMatch } from "../courtStore";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
let mockPlayOn = true;
jest.mock("./courtPlayOn", () => ({ courtPlayOn: () => mockPlayOn }));
jest.mock("../../settings/useSport", () => ({ useSport: () => "basketball" }));
jest.mock("../../watch/useWatch", () => ({ useWatch: () => null }));
jest.mock("expo-file-system", () => jest.requireActual("../memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const MIN = 60_000;
const SETUP = { team: null, opponent: null, position: null };
const track: Track = trackOf([{ mps: 1, seconds: 60 }]);
const at = (minutes: number) => START_MS + minutes * MIN;

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
  mockPlayOn = true;
});

const match = () => withBasketSetup(newBasket(START_MS), SETUP);
const score = (m: BasketUnderWay) => [m.scoreUs, m.scoreThem];

function card() {
  return <FreeRunCard running track={track} onStop={jest.fn()} />;
}

test("my basket is all for «Us», also when the team had scored; «Undo» takes both", () => {
  let m = basketPlayWhistle(match(), at(1));
  m = basketTeamPoints(basketTeamPoints(m, "us", 3), "them", 2);
  m = basketPlayTap(m, "two", at(2));
  m = basketPlayTap(m, "rebound", at(2));
  expect(score(m)).toEqual([5, 2]);
  expect(basketPointsOf(m)).toBe(2);
  m = basketPlayUndo(m);
  expect(score(m)).toEqual([5, 2]);
  m = basketPlayUndo(m);
  expect(score(m)).toEqual([3, 2]);
  m = basketPlayUndo(m);
  expect(score(m)).toEqual([3, 0]);
  m = basketPlayUndo(m);
  expect(score(m)).toEqual([0, 0]);
  m = basketPlayUndo(m);
  expect(m.quarters).toEqual([]);
  expect(basketPlayUndo(m)).toBe(m);
});

test("«Undo» takes back «End quarter» by mistake: the quarter goes on", async () => {
  jest.useFakeTimers({ now: at(1) });
  saveCourtMatch(basketTeamPoints(basketPlayWhistle(match(), at(0)), "us", 2));
  await render(card());
  await fireEvent.press(screen.getByLabelText("End quarter"));
  expect(screen.getByLabelText("Us +1")).toBeDisabled();
  jest.setSystemTime(at(3));
  await fireEvent.press(screen.getByLabelText("Undo"));
  expect(screen.getByLabelText("Us +1")).toBeEnabled();
  expect(screen.getByTestId("play-games")).toHaveTextContent("4'");
  expect(loadCourtMatch()).toMatchObject({
    scoreUs: 2,
    quarters: [{ fromMs: at(0), toMs: null }],
  });
  jest.useRealTimers();
});

test("my points are never more than «Us», whatever is taken back", () => {
  let m = basketPlayWhistle(match(), at(1));
  const steps = [
    (x: BasketUnderWay) => basketPlayTap(x, "three", at(2)),
    (x: BasketUnderWay) => basketTeamPoints(x, "us", 2),
    (x: BasketUnderWay) => basketPlayTap(x, "free_throw", at(2)),
    (x: BasketUnderWay) => basketTeamPoints(x, "them", 1),
    basketPlayUndo,
  ];
  let seed = 11;
  for (let i = 0; i < 400; i += 1) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    m = steps[seed % steps.length](m);
    expect(m.scoreUs).toBeGreaterThanOrEqual(basketPointsOf(m));
    expect(m.scoreUs).toBeLessThanOrEqual(250);
  }
  for (let i = 0; i < 400; i += 1) {
    m = basketPlayUndo(m);
  }
  expect(score(m)).toEqual([0, 0]);
});

test("a score written by hand at the end is no tap's to take back", () => {
  let m = basketPlayTap(basketPlayWhistle(match(), at(1)), "two", at(2));
  m = resumeBasket(basketSetScore(endBasket(m, at(5)), "us", 40));
  expect(score(basketPlayUndo(m))).toEqual([40, 0]);
});

test("the API gets what it got: the score, the player's taps, no field more", () => {
  const plain = basketTap(basketWhistle(match(), at(1)), "two", at(3));
  const played = basketPlayTap(basketPlayWhistle(match(), at(1)), "two", at(3));
  const sent = basketRequest(plain, START_MS, at(10));
  expect(basketRequest(played, START_MS, at(10))).toEqual(sent);
  const more = basketRequest(basketTeamPoints(played, "them", 3), START_MS, at(10));
  expect(Object.keys(more)).toEqual(Object.keys(sent));
  expect(more).toEqual({ ...sent, score_them: 3 });
});

test("a match kept before opens with all it had, and «Undo» still works", async () => {
  const old = basketTap(basketWhistle(match(), at(0)), "three", START_MS + 1000);
  expect(old).not.toHaveProperty("teamPoints");
  expect(old.events[0]).not.toHaveProperty("raised");
  saveCourtMatch(old);
  await render(card());
  expect(screen.getByLabelText("Us: 3")).toBeOnTheScreen();
  expect(screen.getByLabelText("3 points: 1")).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText("Them +2"));
  await fireEvent.press(screen.getByLabelText("Undo"));
  await fireEvent.press(screen.getByLabelText("Undo"));
  expect(loadCourtMatch()).toMatchObject({ scoreUs: 0, scoreThem: 0, events: [] });
});

test("the quarters, their minute and their score on the screen", async () => {
  jest.useFakeTimers({ now: at(1) });
  saveCourtMatch(match());
  await render(card());
  expect(screen.queryByTestId("run-card")).toBeNull();
  expect(screen.getByLabelText("Us +1")).toBeDisabled();
  await fireEvent.press(screen.getByLabelText("Q1"));
  jest.setSystemTime(at(4));
  await fireEvent.press(screen.getByLabelText("Us +3"));
  await fireEvent.press(screen.getByLabelText("Them +1"));
  expect(screen.getByTestId("play-games")).toHaveTextContent("4'");
  await fireEvent.press(screen.getByLabelText("End quarter"));
  expect(screen.getByTestId("play-games")).toHaveTextContent("Pause");
  expect(screen.getByTestId("play-sets")).toHaveTextContent("Q1 3–1");
  expect(screen.getByLabelText("Us +1")).toBeDisabled();
  jest.setSystemTime(at(6));
  await fireEvent.press(screen.getByLabelText("Q2"));
  await fireEvent.press(screen.getByLabelText("2 points: 0"));
  jest.setSystemTime(at(12));
  await fireEvent.press(screen.getByLabelText("End quarter"));
  jest.setSystemTime(at(14));
  await fireEvent.press(screen.getByLabelText("Q3"));
  // The minute of the quarter, and each quarter with its own points.
  expect(screen.getByTestId("play-games")).toHaveTextContent("1'");
  expect(screen.getByTestId("play-sets")).toHaveTextContent("Q3 3–1 2–0");
  await fireEvent.press(screen.getByLabelText("End quarter"));
  await fireEvent.press(screen.getByLabelText("Q4"));
  // The recording's «Stop» ends the last: no whistle more.
  expect(screen.queryByLabelText("End quarter")).toBeNull();
  const kept = loadCourtMatch();
  expect(kept).toMatchObject({ scoreUs: 5, scoreThem: 1 });
  expect(kept?.marks).toHaveLength(3);
  jest.useRealTimers();
});

test("the file that is broken is not opened", () => {
  const m = basketTeamPoints(basketPlayWhistle(match(), at(1)), "us", 2);
  saveCourtMatch(m);
  expect(loadCourtMatch()).toEqual(m);
  saveCourtMatch({ ...m, marks: [{ us: -1, them: 0, taps: 0 }] });
  expect(loadCourtMatch()).toBeNull();
});

test("the end has the points counted, still to change", async () => {
  let m = basketPlayTap(basketPlayWhistle(match(), at(0)), "two", at(0));
  m = basketTeamPoints(m, "them", 3);
  saveCourtMatch(m);
  await render(
    <BasketEnd
      run={{ id: 1, track, route: null, status: "stopped" } as never}
      onDone={jest.fn()}
      now={() => at(2)}
    />,
  );
  expect(loadCourtMatch()).toMatchObject({ scoreUs: 2, scoreThem: 3 });
  expect(screen.getByDisplayValue("3")).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByTestId("basket-score-Them"), "4");
  expect(loadCourtMatch()).toMatchObject({ scoreThem: 4 });
});

test("indoors the same screen; with the switch off, the cards of before", async () => {
  const indoor = { key: "k", match: basketPlayWhistle(match(), at(0)) } as never;
  const view = await render(<CourtIndoorScreen indoor={indoor} nowMs={at(3)} />);
  expect(screen.getByTestId("play-time")).toHaveTextContent("3:00");
  expect(screen.getByLabelText("Us +2")).toBeOnTheScreen();
  await view.unmount();
  mockPlayOn = false;
  const off = await render(<CourtIndoorScreen indoor={indoor} nowMs={at(3)} />);
  expect(screen.getByTestId("court-indoor")).toBeOnTheScreen();
  await off.unmount();
  saveCourtMatch(match());
  await render(card());
  expect(screen.getByTestId("run-card")).toBeOnTheScreen();
  expect(screen.getByTestId("basket-live")).toBeOnTheScreen();
});

test("with less room the score stays large first, then all fits smaller", async () => {
  saveCourtMatch(basketTeamPoints(basketPlayWhistle(match(), at(0)), "us", 2));
  await render(card());
  const size = () =>
    StyleSheet.flatten(screen.getAllByText("2")[0].props.style).fontSize as number;
  const wide = size();
  const layout = (height: number) =>
    fireEvent(screen.getByTestId("play-card"), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width: 320, height } },
    });
  await layout(248);
  expect(size()).toBe(wide);
  await layout(150);
  expect(size()).toBeLessThan(wide);
  expect(screen.getByLabelText("Us +3")).toBeEnabled();
});
