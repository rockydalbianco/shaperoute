/**
 * A basketball match on the cards of the recording (TASK-552 part D2b,
 * ADR-0436): the sheet before the whistle, the quarters and the six taps
 * with their quarter and minute, «Undo», and at the end the score written
 * with the numbers, the counts with + / −, the result.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import type { FreeRun } from "../navigation/freeRun";
import type { Track } from "../navigation/trackRecorder";
import {
  FreeFinishBanner,
  FreeFinishCard,
  FreeRunCard,
} from "../screens/FreeRunScreen";
import type { Sport } from "../settings/sport";
import { START_MS, trackOf } from "../water/fakeTrack";
import { BasketEnd } from "./BasketEnd";
import { BasketLive } from "./BasketLive";
import {
  basketTap,
  type BasketUnderWay,
  basketWhistle,
  newBasket,
  withBasketSetup,
} from "./basketState";
import { isBasketMatch, isMatchesModeSport } from "./courtSport";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { namesOf, rememberNames } from "./matchNames";
import { loadMatch } from "./matchStore";

// The switch as each test sets it: read when the app asks.
let mockCourtOn = false;
jest.mock("./courtOn", () => ({
  get COURT_MATCHES_ON() {
    return mockCourtOn;
  },
}));
let mockSport: Sport = "basketball";
jest.mock("../settings/useSport", () => ({ useSport: () => mockSport }));
jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));
jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const MIN = 60_000;
const NO_TRACK: Track = { fixes: [], distanceM: 0 };
const NO_SETUP = { team: null, opponent: null, position: null };

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
  mockCourtOn = false;
  mockSport = "basketball";
});

/** A clock the test moves. */
function clock(startMs: number) {
  let ms = startMs;
  return {
    now: () => ms,
    to: (next: number) => {
      ms = next;
    },
  };
}

function set(): BasketUnderWay {
  return withBasketSetup(newBasket(START_MS), NO_SETUP);
}

function finished(track: Track): FreeRun {
  return { version: 1, route: [], track, status: "stopped", activity: "running" };
}

test("basketball is a match only while its switch is on", () => {
  expect(isBasketMatch("basketball")).toBe(false);
  expect(isBasketMatch("basketball", true)).toBe(true);
  expect(isBasketMatch("football", true)).toBe(false);
  expect(isBasketMatch(null, true)).toBe(false);
  expect(isMatchesModeSport("basketball")).toBe(false);
  expect(isMatchesModeSport("basketball", true)).toBe(true);
  expect(isMatchesModeSport("futsal")).toBe(true);
  expect(isMatchesModeSport("tennis", true)).toBe(false);
});

test("the sheet before the whistle, then the match; names come back", async () => {
  rememberNames("Bar Sport", "Old Boys");
  const time = clock(START_MS);
  await render(<BasketLive track={NO_TRACK} now={time.now} />);
  expect(screen.getByTestId("basket-start")).toBeOnTheScreen();
  // The five positions, and none of football's; no format, no «Indoors».
  for (const name of [
    "Point guard",
    "Shooting guard",
    "Small forward",
    "Power forward",
    "Center",
  ]) {
    expect(screen.getByRole("button", { name })).toBeOnTheScreen();
  }
  expect(screen.queryByRole("button", { name: "Goalkeeper" })).toBeNull();
  expect(screen.queryByRole("button", { name: "11-a-side" })).toBeNull();
  expect(screen.queryByLabelText("Indoors")).toBeNull();
  // A name of before is one tap.
  await fireEvent.press(screen.getByRole("button", { name: "Bar Sport" }));
  await fireEvent.changeText(screen.getByLabelText("Opponent"), "  Real Stazione ");
  await fireEvent.press(screen.getByRole("button", { name: "Center" }));
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByTestId("basket-live")).toBeOnTheScreen();
  expect(loadCourtMatch()?.setup).toEqual({
    team: "Bar Sport",
    opponent: "Real Stazione",
    position: "center",
  });
  expect(namesOf("opponent")).toEqual(["Real Stazione", "Old Boys"]);
  // Football's file is not written.
  expect(loadMatch()).toBeNull();
});

test("everything on the sheet may stay empty", async () => {
  await render(<BasketLive track={NO_TRACK} />);
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(loadCourtMatch()?.setup).toEqual(NO_SETUP);
  expect(loadCourtMatch()?.set).toBe(true);
});

test("the quarters, the six taps with quarter and minute, and «Undo»", async () => {
  const time = clock(START_MS);
  saveCourtMatch(set());
  await render(<BasketLive track={NO_TRACK} now={time.now} />);
  for (const name of [
    "2 points: 0",
    "3 points: 0",
    "Free throw: 0",
    "Rebound: 0",
    "Assist: 0",
    "Foul: 0",
  ]) {
    expect(screen.getByRole("button", { name })).toBeOnTheScreen();
  }
  await fireEvent.press(screen.getByRole("button", { name: "Q1" }));
  time.to(START_MS + 2 * MIN + 5000);
  await fireEvent.press(screen.getByRole("button", { name: "3 points: 0" }));
  expect(screen.getByRole("button", { name: "3 points: 1" })).toBeOnTheScreen();
  expect(screen.getByTestId("basket-last")).toHaveTextContent("🎯 3 points Q1 3'");
  expect(screen.getByTestId("basket-status")).toHaveTextContent("Q1 · 3'");
  await fireEvent.press(screen.getByRole("button", { name: "Foul: 0" }));
  await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
  expect(screen.getByRole("button", { name: "Foul: 0" })).toBeOnTheScreen();
  // The pause, then the next quarter.
  time.to(START_MS + 10 * MIN);
  await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
  expect(screen.getByTestId("basket-status")).toHaveTextContent("Pause");
  // A tap in the pause has no minute.
  await fireEvent.press(screen.getByRole("button", { name: "Rebound: 0" }));
  expect(screen.getByTestId("basket-last")).toHaveTextContent("🙌 Rebound");
  expect(screen.getByTestId("basket-last")).not.toHaveTextContent("Q1");
  time.to(START_MS + 12 * MIN);
  await fireEvent.press(screen.getByRole("button", { name: "Q2" }));
  time.to(START_MS + 12 * MIN + 30_000);
  await fireEvent.press(screen.getByRole("button", { name: "2 points: 0" }));
  expect(screen.getByTestId("basket-last")).toHaveTextContent("🏀 2 points Q2 1'");
  const kept = loadCourtMatch();
  expect(kept?.quarters).toHaveLength(2);
  expect([kept?.events.length, kept?.scoreUs]).toEqual([3, 5]);
});

test("the fourth quarter ends with the recording: no button for it", async () => {
  const time = clock(START_MS);
  let m = set();
  for (let i = 0; i < 7; i += 1) {
    m = basketWhistle(m, START_MS + i * 30_000);
  }
  saveCourtMatch(m);
  // The fourth quarter began at 3': a minute into it.
  time.to(START_MS + 4 * MIN);
  await render(<BasketLive track={NO_TRACK} now={time.now} />);
  expect(screen.getByTestId("basket-status")).toHaveTextContent("Q4 · 2'");
  expect(screen.queryByRole("button", { name: "Pause" })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Q\d$/ })).toBeNull();
});

test("a match left under way is found again; one of before is not", async () => {
  const time = clock(START_MS + 2 * MIN);
  saveCourtMatch(
    basketTap(basketWhistle(set(), START_MS + MIN), "two", START_MS + 2 * MIN),
  );
  const first = await render(<BasketLive track={NO_TRACK} now={time.now} />);
  expect(screen.getByRole("button", { name: "2 points: 1" })).toBeOnTheScreen();
  await first.unmount();
  // The next day: a new match, its sheet first.
  time.to(START_MS + 24 * 60 * MIN);
  await render(<BasketLive track={NO_TRACK} now={time.now} />);
  expect(screen.getByTestId("basket-start")).toBeOnTheScreen();
});

test("the end: the score written, the counts with + / −, the result; the quarter on ends", async () => {
  const track = trackOf([{ mps: 2, seconds: 50 * 60 }]);
  const time = clock(START_MS + 51 * MIN);
  let m = basketWhistle(set(), START_MS + MIN);
  m = basketTap(m, "two", START_MS + 4 * MIN);
  m = basketTap(m, "three", START_MS + 6 * MIN);
  saveCourtMatch(m);
  await render(<BasketEnd run={finished(track)} onDone={jest.fn()} now={time.now} />);
  expect(screen.getByTestId("basket-end")).toBeOnTheScreen();
  // 5–0 from the baskets.
  expect(screen.getByLabelText("Us")).toHaveDisplayValue("5");
  expect(screen.getByTestId("basket-result")).toHaveTextContent("Won");
  expect(screen.getByLabelText("Points scored: 5")).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText("Them"), "52");
  expect(screen.getByTestId("basket-result")).toHaveTextContent("Lost");
  await fireEvent.changeText(screen.getByLabelText("Us"), "5");
  await fireEvent.changeText(screen.getByLabelText("Us"), "58");
  expect(screen.getByTestId("basket-result")).toHaveTextContent("Won");
  expect(loadCourtMatch()?.scoreUs).toBe(58);
  // Letters are not a score; a number past the most is the most.
  await fireEvent.changeText(screen.getByLabelText("Them"), "9x9z9");
  expect(loadCourtMatch()?.scoreThem).toBe(250);
  await fireEvent.changeText(screen.getByLabelText("Them"), "58");
  expect(screen.getByTestId("basket-result")).toHaveTextContent("Tied");
  // «Us» never under the player's own points: left, the field shows it.
  await fireEvent.changeText(screen.getByLabelText("Us"), "2");
  await fireEvent(screen.getByLabelText("Us"), "blur");
  expect(screen.getByLabelText("Us")).toHaveDisplayValue("5");
  // A free throw added at the end; six fouls at most.
  await fireEvent.press(screen.getByRole("button", { name: "Free throw +" }));
  expect(screen.getByLabelText("Free throw: 1")).toBeOnTheScreen();
  expect(screen.getByLabelText("Points scored: 6")).toBeOnTheScreen();
  expect(screen.getByLabelText("Us")).toHaveDisplayValue("6");
  for (let i = 0; i < 6; i += 1) {
    await fireEvent.press(screen.getByRole("button", { name: "Foul +" }));
  }
  expect(screen.getByRole("button", { name: "Foul +" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Rebound −" })).toBeDisabled();
  await fireEvent.press(screen.getByRole("button", { name: "3 points −" }));
  expect(screen.getByLabelText("Points scored: 3")).toBeOnTheScreen();
  expect(screen.getByTestId("basket-taps")).toHaveTextContent("🏀 2 points Q1 4'");
  // The first quarter, still on, ended at the last fix.
  const kept = loadCourtMatch();
  expect(kept?.quarters[0].toMs).toBe(START_MS + 50 * MIN);
  expect(kept?.endedMs).toBe(START_MS + 50 * MIN);
});

test("on the screens of the recording, basketball is a match only with its switch", async () => {
  const track = trackOf([{ mps: 2, seconds: 50 * 60 }]);
  // Off: a run of basketball is a run, as today.
  const off = await render(
    <FreeRunCard running={false} track={track} onStop={jest.fn()} />,
  );
  expect(screen.queryByTestId("basket-start")).toBeNull();
  await off.unmount();
  const offEnd = await render(
    <FreeFinishCard run={finished(track)} onDone={jest.fn()} />,
  );
  expect(screen.queryByTestId("basket-end")).toBeNull();
  await offEnd.unmount();
  expect(loadCourtMatch()).toBeNull();
  // On: the sheet over the recording, the end, the banner.
  mockCourtOn = true;
  const live = await render(
    <FreeRunCard running={false} track={track} onStop={jest.fn()} />,
  );
  expect(screen.getByTestId("basket-start")).toBeOnTheScreen();
  await live.unmount();
  const end = await render(<FreeFinishCard run={finished(track)} onDone={jest.fn()} />);
  expect(screen.getByTestId("basket-end")).toBeOnTheScreen();
  await end.unmount();
  await render(<FreeFinishBanner />);
  expect(screen.getByText("Where you played")).toBeOnTheScreen();
  // Football keeps its own.
  mockSport = "football";
  await render(<FreeRunCard running={false} track={track} onStop={jest.fn()} />);
  expect(screen.getByTestId("match-start")).toBeOnTheScreen();
  expect(screen.queryByTestId("basket-start")).toBeNull();
});
