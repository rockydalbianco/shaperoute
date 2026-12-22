/**
 * A match of tennis or padel on the cards of the recording (TASK-552 part
 * H2b, ADR-0436): the sheet before the match (format or side remembered),
 * the games with «Us» and «Them» (the set closes on its own), the four
 * taps, «Undo», and at the end the games of each set with + / −, the sets
 * won and the result.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import {
  FreeFinishBanner,
  FreeFinishCard,
  FreeRunCard,
} from "../screens/FreeRunScreen";
import type { Sport } from "../settings/sport";
import type { FreeRun } from "../navigation/freeRun";
import type { Track } from "../navigation/trackRecorder";
import { START_MS, trackOf } from "../water/fakeTrack";
import { isMatchesModeSport, isTennisMatch } from "./courtSport";
import { namesOf, rememberNames } from "./matchNames";
import { loadTennisChoices, rememberTennisChoices } from "./tennisChoices";
import { setRowsOf, TennisEnd } from "./TennisEnd";
import { TennisLive } from "./TennisLive";
import { newTennis, tennisGame, tennisTap, withTennisSetup } from "./tennisState";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";
import { tennisRowLine } from "./tennisText";

// The switch as each test sets it: read when the app asks.
let mockCourtOn = false;
jest.mock("./courtOn", () => ({
  get COURT_MATCHES_ON() {
    return mockCourtOn;
  },
}));
let mockSport: Sport = "tennis";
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
const NO_SETUP = { format: null, side: null, team: null, opponent: null };

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
  mockCourtOn = false;
  mockSport = "tennis";
});

function clock(startMs: number) {
  let ms = startMs;
  return {
    now: () => ms,
    to: (next: number) => {
      ms = next;
    },
  };
}

function finished(track: Track): FreeRun {
  return { version: 1, route: [], track, status: "stopped", activity: "running" };
}

test("tennis: «Singles» or «Doubles», remembered; names come back", async () => {
  rememberNames("Luca / Marta", "Circolo Lago");
  const time = clock(START_MS);
  await render(<TennisLive sport="tennis" track={NO_TRACK} now={time.now} />);
  expect(screen.getByTestId("tennis-start")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Left side" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Doubles" }));
  await fireEvent.press(screen.getByRole("button", { name: "Luca / Marta" }));
  await fireEvent.changeText(screen.getByLabelText("Opponent"), " Old Boys ");
  time.to(START_MS + MIN);
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByTestId("tennis-live")).toBeOnTheScreen();
  const kept = loadTennisMatch();
  expect(kept?.setup).toEqual({
    format: "doubles",
    side: null,
    team: "Luca / Marta",
    opponent: "Old Boys",
  });
  expect(kept?.sets).toEqual([{ fromMs: START_MS + MIN, toMs: null, us: 0, them: 0 }]);
  expect(loadTennisChoices().format).toBe("doubles");
  expect(namesOf("opponent")[0]).toBe("Old Boys");
});

test("padel: the side, offered as chosen the last time", async () => {
  rememberTennisChoices({ format: null, side: "right_side" });
  await render(<TennisLive sport="padel" track={NO_TRACK} />);
  expect(screen.queryByRole("button", { name: "Singles" })).toBeNull();
  expect(screen.getByRole("button", { name: "Right side" })).toBeSelected();
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(loadTennisMatch()?.setup.side).toBe("right_side");
  expect(loadTennisMatch()?.sport).toBe("padel");
});

/** The four points of a game to love. */
async function game(side: "us" | "them") {
  for (let i = 0; i < 4; i += 1) {
    await fireEvent.press(screen.getByTestId(`tennis-point-${side}`));
  }
}

test("points with «Us» and «Them»: the game and the set close on their own; «Undo»", async () => {
  const time = clock(START_MS);
  await render(<TennisLive sport="tennis" track={NO_TRACK} now={time.now} />);
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByTestId("tennis-status")).toHaveTextContent("Set 1 · 1'");
  for (let i = 0; i < 5; i += 1) {
    time.to(START_MS + (i + 1) * MIN);
    await game("us");
  }
  time.to(START_MS + 6 * MIN);
  await game("them");
  expect(screen.getByTestId("tennis-sets")).toHaveTextContent("5-1");
  expect(screen.getByLabelText("Us: 0")).toBeOnTheScreen();
  expect(screen.getByTestId("tennis-last")).toHaveTextContent("Them");
  await game("us");
  // 6-1: set 2 begins.
  expect(screen.getByTestId("tennis-status")).toHaveTextContent("Set 2 · 1'");
  expect(screen.getByTestId("tennis-sets")).toHaveTextContent("6-1 0-0");
  expect(screen.getByLabelText("Us: 0")).toBeOnTheScreen();
  // A tap, then «Undo» takes back the tap, then the point that
  // closed the game and the set.
  time.to(START_MS + 9 * MIN);
  await fireEvent.press(screen.getByRole("button", { name: "Ace: 0" }));
  expect(screen.getByTestId("tennis-last")).toHaveTextContent("🎯 Ace Set 2 4'");
  await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
  expect(screen.getByRole("button", { name: "Ace: 0" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
  expect(screen.getByTestId("tennis-status")).toHaveTextContent("Set 1 · 10'");
  expect(screen.getByTestId("tennis-sets")).toHaveTextContent("5-1");
  expect(screen.getByLabelText("Us: 40")).toBeOnTheScreen();
  expect(loadTennisMatch()?.sets).toHaveLength(1);
});

test("an app closed in the middle opens on its match; the next day a new one", async () => {
  const time = clock(START_MS);
  const first = await render(
    <TennisLive sport="padel" track={NO_TRACK} now={time.now} />,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  await game("them");
  await fireEvent.press(screen.getByTestId("tennis-point-them"));
  await first.unmount();
  const again = await render(
    <TennisLive sport="padel" track={NO_TRACK} now={time.now} />,
  );
  expect(screen.getByTestId("tennis-sets")).toHaveTextContent("0-1");
  expect(screen.getByLabelText("Them: 15")).toBeOnTheScreen();
  await again.unmount();
  // Another sport's sheet, not this match.
  const tennis = await render(
    <TennisLive sport="tennis" track={NO_TRACK} now={time.now} />,
  );
  expect(screen.getByTestId("tennis-start")).toBeOnTheScreen();
  await tennis.unmount();
  time.to(START_MS + 24 * 60 * MIN);
  await render(<TennisLive sport="padel" track={NO_TRACK} now={time.now} />);
  expect(screen.getByTestId("tennis-start")).toBeOnTheScreen();
});

test("the end: the sets with + / −, a set added, the result, the counts", async () => {
  const track = trackOf([{ mps: 2, seconds: 50 * 60 }]);
  const time = clock(START_MS + 51 * MIN);
  let m = withTennisSetup(newTennis("tennis", START_MS), NO_SETUP, START_MS + MIN);
  for (let i = 0; i < 6; i += 1) {
    m = tennisGame(m, "them", START_MS + (2 + i) * MIN);
  }
  m = tennisGame(m, "us", START_MS + 10 * MIN);
  m = tennisTap(m, "ace", START_MS + 11 * MIN);
  saveTennisMatch(m);
  await render(
    <TennisEnd
      sport="tennis"
      run={finished(track)}
      onDone={jest.fn()}
      now={time.now}
    />,
  );
  expect(screen.getByTestId("tennis-end")).toBeOnTheScreen();
  // 0-6 and 1-0: lost one; the second, not finished, counts for neither.
  expect(screen.getByTestId("tennis-result")).toHaveTextContent("0–1 · Lost");
  expect(screen.getByLabelText("Set 1 Them: 6")).toBeOnTheScreen();
  expect(screen.getByLabelText("Set 2 Us: 1")).toBeOnTheScreen();
  // A row more, for a third set.
  expect(screen.getByTestId("tennis-set-3")).toBeOnTheScreen();
  for (let i = 0; i < 5; i += 1) {
    await fireEvent.press(screen.getByRole("button", { name: "Set 2 Us +" }));
  }
  expect(screen.getByLabelText("Set 2 Us: 6")).toBeOnTheScreen();
  expect(screen.getByTestId("tennis-result")).toHaveTextContent("1–1 · Tied");
  await fireEvent.press(screen.getByRole("button", { name: "Set 3 Us +" }));
  // 1-0 in the third: not finished, still level.
  expect(screen.getByTestId("tennis-result")).toHaveTextContent("1–1 · Tied");
  for (let i = 0; i < 5; i += 1) {
    await fireEvent.press(screen.getByRole("button", { name: "Set 3 Us +" }));
  }
  expect(screen.getByTestId("tennis-result")).toHaveTextContent("2–1 · Won");
  expect(screen.getByTestId("tennis-set-4")).toBeOnTheScreen();
  expect(loadTennisMatch()?.sets).toHaveLength(3);
  expect(screen.getByRole("button", { name: "Set 1 Us −" })).toBeDisabled();
  // The taps with + / −, and the timed one with its set and minute.
  expect(screen.getByTestId("tennis-taps")).toHaveTextContent("🎯 Ace Set 2 5'");
  await fireEvent.press(screen.getByRole("button", { name: "Double fault +" }));
  expect(screen.getByLabelText("Double fault: 1")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Ace −" }));
  expect(screen.getByLabelText("Ace: 0")).toBeOnTheScreen();
  expect(screen.queryByTestId("tennis-taps")).toBeNull();
});

test("rows of sets at the end: no more than the sport's", () => {
  let m = withTennisSetup(newTennis("padel", START_MS), NO_SETUP, START_MS);
  expect(setRowsOf(m)).toBe(1);
  for (let i = 0; i < 18; i += 1) {
    m = tennisGame(m, "us", START_MS + i * MIN);
  }
  expect(setRowsOf(m)).toBe(3);
  expect(setRowsOf(newTennis("tennis", START_MS))).toBe(1);
});

test("the line of a match of the list, with its sets", () => {
  const row = { team: "A", opponent: "B", score_us: 2, score_them: 1 };
  expect(
    tennisRowLine({
      ...row,
      sets: [
        { us: 6, them: 4 },
        { us: 3, them: 6 },
        { us: 7, them: 6 },
      ],
    }),
  ).toBe("A 2–1 B · 6-4 3-6 7-6");
  expect(tennisRowLine({ ...row, sets: null })).toBe("A 2–1 B");
  expect(
    tennisRowLine({
      team: null,
      opponent: null,
      score_us: null,
      score_them: null,
      sets: null,
    }),
  ).toBeNull();
});

test("tennis and padel are matches only while their switch is on", () => {
  expect(isTennisMatch("tennis")).toBe(false);
  expect(isTennisMatch("padel", true)).toBe(true);
  expect(isTennisMatch("basketball", true)).toBe(false);
  expect(isTennisMatch(null, true)).toBe(false);
  expect(isMatchesModeSport("padel")).toBe(false);
  expect(isMatchesModeSport("tennis", true)).toBe(true);
});

test("on the screens of the recording, padel is a match only with its switch", async () => {
  mockSport = "padel";
  const track = trackOf([{ mps: 2, seconds: 50 * 60 }]);
  // Off: a run of padel is a run, as today.
  const off = await render(
    <FreeRunCard running={false} track={track} onStop={jest.fn()} />,
  );
  expect(screen.queryByTestId("tennis-start")).toBeNull();
  await off.unmount();
  const offEnd = await render(
    <FreeFinishCard run={finished(track)} onDone={jest.fn()} />,
  );
  expect(screen.queryByTestId("tennis-end")).toBeNull();
  await offEnd.unmount();
  expect(loadTennisMatch()).toBeNull();
  // On: the sheet over the recording, the end, the banner.
  mockCourtOn = true;
  const live = await render(
    <FreeRunCard running={false} track={track} onStop={jest.fn()} />,
  );
  expect(screen.getByTestId("tennis-start")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Left side" })).toBeOnTheScreen();
  await live.unmount();
  const end = await render(<FreeFinishCard run={finished(track)} onDone={jest.fn()} />);
  expect(screen.getByTestId("tennis-end")).toBeOnTheScreen();
  await end.unmount();
  await render(<FreeFinishBanner />);
  expect(screen.getByText("Where you played")).toBeOnTheScreen();
});
