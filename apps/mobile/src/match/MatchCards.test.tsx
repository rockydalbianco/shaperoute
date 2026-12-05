/**
 * A football or five-a-side match on the screens of the recording (TASK-552
 * part B3, ADR-0436): the sheet before the whistle over the recording, the
 * halves and the taps with their minute, «Undo», and at the end the score
 * with + / −, the counts, the result; the map's banner says where it was
 * played.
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
import { MatchEnd } from "./MatchEnd";
import { MatchLive } from "./MatchLive";
import { namesOf, rememberNames } from "./matchNames";
import { newMatch, tap, whistle, withSetup } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";

let mockSport: Sport = "football";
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

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
  mockSport = "football";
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

/** A match of an hour and ten minutes, at 4 m/s. */
function played(): Track {
  return trackOf([{ mps: 4, seconds: 70 * 60 }]);
}

function finished(track: Track): FreeRun {
  // The free run's file keeps the numbers' activity; the sport is «Settings»'.
  return { version: 1, route: [], track, status: "stopped", activity: "running" };
}

test("the sheet before the whistle, then the match; names come back", async () => {
  rememberNames("Bar Sport", "Old Boys");
  const time = clock(START_MS);
  await render(<MatchLive sport="football" track={NO_TRACK} now={time.now} />);
  expect(screen.getByTestId("match-start")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "7-a-side" }));
  // A name of before is one tap.
  await fireEvent.press(screen.getByRole("button", { name: "Bar Sport" }));
  await fireEvent.changeText(screen.getByLabelText("Opponent"), "  Real Stazione ");
  await fireEvent.press(screen.getByRole("button", { name: "Midfielder" }));
  // Five-a-side's positions are not football's.
  expect(screen.queryByRole("button", { name: "Pivot" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByTestId("match-live")).toBeOnTheScreen();
  expect(loadMatch()?.setup).toEqual({
    format: "seven",
    team: "Bar Sport",
    opponent: "Real Stazione",
    position: "midfielder",
  });
  expect(namesOf("opponent")).toEqual(["Real Stazione", "Old Boys"]);
});

test("five-a-side has no format and its own positions", async () => {
  await render(<MatchLive sport="futsal" track={NO_TRACK} />);
  expect(screen.queryByRole("button", { name: "11-a-side" })).toBeNull();
  for (const name of ["Goalkeeper", "Winger", "Pivot", "Universal"]) {
    expect(screen.getByRole("button", { name })).toBeOnTheScreen();
  }
});

test("the halves, the taps with their minute, and «Undo»", async () => {
  const time = clock(START_MS);
  saveMatch(
    withSetup(newMatch("football", START_MS), {
      format: null,
      team: null,
      opponent: null,
      position: null,
    }),
  );
  await render(<MatchLive sport="football" track={NO_TRACK} now={time.now} />);
  await fireEvent.press(screen.getByRole("button", { name: "1st half" }));
  time.to(START_MS + 23 * MIN + 5000);
  await fireEvent.press(screen.getByRole("button", { name: "Goal: 0" }));
  expect(screen.getByRole("button", { name: "Goal: 1" })).toBeOnTheScreen();
  expect(screen.getByTestId("match-last")).toHaveTextContent("⚽ Goal 24'");
  await fireEvent.press(screen.getByRole("button", { name: "Yellow card: 0" }));
  await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
  expect(screen.getByRole("button", { name: "Yellow card: 0" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Half-time" }));
  expect(screen.getByText("Half-time")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "2nd half" }));
  // The second half ends with the recording: no button for it.
  expect(screen.queryByRole("button", { name: "2nd half" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Half-time" })).toBeNull();
  expect(loadMatch()?.halves).toHaveLength(2);
});

test("a match left under way is found again; one of before is not", async () => {
  const time = clock(START_MS + 2 * MIN);
  const kept = tap(
    whistle(
      withSetup(newMatch("futsal", START_MS), {
        format: null,
        team: null,
        opponent: null,
        position: null,
      }),
      START_MS + MIN,
    ),
    "goal",
    START_MS + 2 * MIN,
  );
  saveMatch(kept);
  const first = await render(
    <MatchLive sport="futsal" track={NO_TRACK} now={time.now} />,
  );
  expect(screen.getByRole("button", { name: "Goal: 1" })).toBeOnTheScreen();
  await first.unmount();
  // The next day: a new match, its sheet first.
  time.to(START_MS + 24 * 60 * MIN);
  await render(<MatchLive sport="futsal" track={NO_TRACK} now={time.now} />);
  expect(screen.getByTestId("match-start")).toBeOnTheScreen();
});

test("the end: score with + / −, counts, result; the half on ends", async () => {
  const track = played();
  const time = clock(START_MS + 71 * MIN);
  let m = withSetup(newMatch("football", START_MS), {
    format: "eleven",
    team: null,
    opponent: null,
    position: null,
  });
  m = whistle(m, START_MS + MIN);
  m = tap(m, "goal", START_MS + 10 * MIN);
  m = whistle(whistle(m, START_MS + 31 * MIN), START_MS + 36 * MIN);
  saveMatch(m);
  await render(
    <MatchEnd
      run={finished(track)}
      activity="football"
      onDone={jest.fn()}
      now={time.now}
    />,
  );
  expect(screen.getByTestId("match-end")).toBeOnTheScreen();
  // 1–0 from the goal; «Us» does not go under it.
  expect(screen.getByLabelText("Us: 1")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Us −" })).toBeDisabled();
  expect(screen.getByTestId("match-result")).toHaveTextContent("Won");
  await fireEvent.press(screen.getByRole("button", { name: "Them +" }));
  expect(screen.getByTestId("match-result")).toHaveTextContent("Tied");
  await fireEvent.press(screen.getByRole("button", { name: "Them +" }));
  expect(screen.getByTestId("match-result")).toHaveTextContent("Lost");
  // A goal added at the end, the score with it; a red card, one at most.
  await fireEvent.press(screen.getByRole("button", { name: "Goal +" }));
  expect(screen.getByLabelText("Goal: 2")).toBeOnTheScreen();
  expect(screen.getByLabelText("Us: 2")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Red card +" }));
  expect(screen.getByRole("button", { name: "Red card +" })).toBeDisabled();
  expect(screen.getByTestId("match-taps")).toHaveTextContent("⚽ Goal 10'");
  // The second half, still on, ended at the last fix.
  const kept = loadMatch();
  expect(kept?.halves[1].toMs).toBe(START_MS + 70 * MIN);
  expect(kept?.endedMs).toBe(START_MS + 70 * MIN);
});

test("on the screens of the recording, a match is a match", async () => {
  const track = played();
  saveMatch(newMatch("football", START_MS));
  const live = await render(
    <FreeRunCard running={false} track={track} onStop={jest.fn()} />,
  );
  expect(screen.getByTestId("match-start")).toBeOnTheScreen();
  await live.unmount();
  await render(<FreeFinishCard run={finished(track)} onDone={jest.fn()} />);
  expect(screen.getByTestId("match-end")).toBeOnTheScreen();
  await render(<FreeFinishBanner />);
  expect(screen.getByText("Where you played")).toBeOnTheScreen();
  // Another sport keeps its own.
  mockSport = "run";
  await render(<FreeRunCard running={false} track={track} onStop={jest.fn()} />);
  expect(screen.queryByTestId("match-live")).toBeNull();
  expect(screen.queryByTestId("match-start")).toBeNull();
});
