/**
 * The playing screen of tennis and padel (TASK-552 part N1): behind its
 * switch, full screen from «Done», with the score, «Undo» and the taps and
 * none of the run's numbers; it stays when the GPS goes, opens again on the
 * match kept, stops only when held, and tells a screen reader the score.
 * The other sports keep the card they had.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { setCurrentOwner } from "../../account/currentOwner";
import type { Track } from "../../navigation/trackRecorder";
import { FreeRunCard } from "../../screens/FreeRunScreen";
import type { Sport } from "../../settings/sport";
import { START_MS, trackOf } from "../../water/fakeTrack";
import { newTennis, tennisPoint, withTennisSetup } from "../tennisState";
import { loadTennisMatch, saveTennisMatch } from "../tennisStore";
import { COURT_PLAY_ON } from "./courtPlayOn";

let mockPlayOn = true;
jest.mock("./courtPlayOn", () => ({
  COURT_PLAY_ON: jest.requireActual("./courtPlayOn").COURT_PLAY_ON,
  courtPlayOn: () => mockPlayOn,
}));
let mockSport: Sport = "tennis";
jest.mock("../../settings/useSport", () => ({ useSport: () => mockSport }));
let mockBpm: number | null = null;
jest.mock("../../watch/useWatch", () => ({ useWatch: () => mockBpm }));
jest.mock("expo-file-system", () => jest.requireActual("../memoryFiles.testing"));
jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
}));
const mockAwake = jest.fn((_tag: string) => Promise.resolve());
const mockAsleep = jest.fn((_tag: string) => Promise.resolve());
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: (tag: string) => mockAwake(tag),
  deactivateKeepAwake: (tag: string) => mockAsleep(tag),
}));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const SETUP = { format: null, side: null, team: null, opponent: null };
const NO_TRACK: Track = { fixes: [], distanceM: 0 };
const RUN_WORDS = [/^km$/, /kilometres/, /\/km/, "Map", "Data", "Compass"];

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
  mockPlayOn = true;
  mockSport = "tennis";
  mockBpm = null;
  mockAwake.mockClear();
  mockAsleep.mockClear();
});

const track = trackOf([{ mps: 1, seconds: 60 }]);

/** A match under way of this recording, `points` to us already. */
function kept(points = 0, sport: "tennis" | "padel" = "tennis") {
  let match = withTennisSetup(newTennis(sport, START_MS), SETUP, START_MS);
  for (let i = 0; i < points; i += 1) {
    match = tennisPoint(match, "us", START_MS + 1000);
  }
  saveTennisMatch(match);
}

function card(props: Partial<Parameters<typeof FreeRunCard>[0]> = {}) {
  return <FreeRunCard running track={track} onStop={jest.fn()} {...props} />;
}

test("the switch is off until the user has tried it", () => {
  expect(COURT_PLAY_ON).toBe(false);
});

test("off: the cards of the recording as before", async () => {
  mockPlayOn = false;
  kept();
  await render(card());
  expect(screen.queryByTestId("play-screen")).toBeNull();
  expect(screen.getByTestId("tennis-live")).toBeOnTheScreen();
  expect(screen.getByTestId("run-card")).toBeOnTheScreen();
});

test.each(["running", "road_cycling", "hiking", "football", "basketball"] as Sport[])(
  "on, %s keeps its card",
  async (sport) => {
    mockSport = sport;
    await render(card());
    expect(screen.queryByTestId("play-screen")).toBeNull();
    expect(screen.queryByTestId("play-before")).toBeNull();
    expect(screen.getByTestId("run-card")).toBeOnTheScreen();
  },
);

test.each(["tennis", "padel"] as const)(
  "%s: the sheet, then at «Done» the whole screen, nothing of a run",
  async (sport) => {
    mockSport = sport;
    mockBpm = 142;
    await render(card());
    expect(screen.getByTestId("tennis-start")).toBeOnTheScreen();
    expect(screen.queryByTestId("play-screen")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByTestId("play-screen")).toBeOnTheScreen();
    expect(screen.queryByTestId("run-card")).toBeNull();
    for (const word of RUN_WORDS) {
      expect(screen.queryByText(word)).toBeNull();
    }
    expect(screen.getByLabelText("142 bpm")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("play-point-us"));
    await fireEvent.press(screen.getByTestId("play-point-us"));
    await fireEvent.press(screen.getByTestId("play-point-them"));
    expect(screen.getByLabelText("Us: 30")).toBeOnTheScreen();
    expect(screen.getByLabelText("Them: 15")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByLabelText("Them: 0")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Ace: 0" }));
    expect(screen.getByRole("button", { name: "Ace: 1" })).toBeOnTheScreen();
    expect(loadTennisMatch()?.events).toHaveLength(1);
  },
);

test("opened again in the middle: the score of the file, the time of the track", async () => {
  kept(6);
  await render(card());
  expect(screen.getByTestId("play-games")).toHaveTextContent("1–0");
  expect(screen.getByLabelText("Us: 30")).toBeOnTheScreen();
  expect(screen.getByTestId("play-time")).not.toHaveTextContent("0:00");
});

test("the GPS gone: the screen stays awake, the time stays, the score goes on", async () => {
  kept(1);
  const pause = { fromMs: START_MS + 60_000, toMs: null };
  const still = { ...track, pauses: [pause] } as Track;
  const view = await render(card({ track: still }));
  expect(screen.getByTestId("play-time")).toHaveTextContent("1:00");
  await view.rerender(card({ running: false, track: NO_TRACK }));
  expect(screen.getByTestId("play-screen")).toBeOnTheScreen();
  expect(screen.getByTestId("play-time")).toHaveTextContent("1:00");
  expect(screen.getByText("Location is off")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("play-point-us"));
  expect(screen.getByLabelText("Us: 30")).toBeOnTheScreen();
  expect(mockAwake).toHaveBeenCalledWith("run");
  expect(mockAsleep).not.toHaveBeenCalled();
});

test("«Stop» only paused and only held; paused, nothing counts", async () => {
  kept(1);
  const onStop = jest.fn();
  const view = await render(card({ onStop }));
  expect(screen.queryByLabelText("Stop")).toBeNull();
  const paused = {
    ...track,
    pauses: [{ fromMs: START_MS + 60_000, toMs: null }],
  } as Track;
  await view.rerender(card({ onStop, track: paused }));
  expect(screen.getByTestId("play-note")).toHaveTextContent("Paused");
  await fireEvent.press(screen.getByTestId("play-point-us"));
  await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
  expect(screen.getByLabelText("Us: 15")).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText("Stop"));
  expect(onStop).not.toHaveBeenCalled();
  await fireEvent(screen.getByLabelText("Stop"), "longPress");
  expect(onStop).toHaveBeenCalledTimes(1);
});

test("a screen reader hears the score after each point", async () => {
  const say = jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => {});
  say.mockClear();
  kept(3);
  await render(card());
  expect(say).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("play-point-them"));
  expect(say).toHaveBeenLastCalledWith("Us: 40, Them: 15. Set 1: 0–0");
  await fireEvent.press(screen.getByTestId("play-point-us"));
  expect(say).toHaveBeenLastCalledWith("Us: 0, Them: 0. Set 1: 1–0");
  say.mockRestore();
});
