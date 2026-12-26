import { act, renderHook } from "@testing-library/react-native";

import { newGolfRound } from "../golf/golfState";
import { loadGolfRound, saveGolfRound } from "../golf/golfStore";
import { FREE_ROUTE } from "../navigation/freeRun";
import { emptyTrack, type Track, type TrackFix } from "../navigation/trackRecorder";
import { startRun } from "../navigation/trackStore";
import { newBasket } from "./basketState";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { forgetMatchOfRunInFile } from "./forgetMatchOfRun";
import { useMatchUnderWay } from "./MatchLive";
import { keepMatchOfRun, loadMatchOutbox } from "./matchOut";
import { changeScore, newMatch } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { newTennis } from "./tennisState";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";

// TASK-700: «Discard» or «Done» lets go of the match of the run, and an end
// card that did not find its match keeps a score typed on it at «Save».

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;

function fix(atMs: number, northM = 0): TrackFix {
  return { point: [46.0122 + northM / 111_195, 11.2986], timeMs: atMs, accuracyM: 5 };
}

beforeEach(() => {
  files.clear();
});

function runInFile(): void {
  const run = startRun(FREE_ROUTE, T0);
  run.onFix(fix(T0 + MIN), false);
  run.onFix(fix(T0 + 40 * MIN, 80), false);
  run.stop();
}

test("«Discard» lets go of the match, the court match and the round of the run", () => {
  runInFile();
  saveMatch(newMatch("football", T0));
  saveCourtMatch(newBasket(T0));
  saveTennisMatch(newTennis("padel", T0));
  saveGolfRound(newGolfRound(T0, 9));
  forgetMatchOfRunInFile(T0 + 41 * MIN);
  expect(loadMatch()).toBeNull();
  expect(loadCourtMatch()).toBeNull();
  expect(loadTennisMatch()).toBeNull();
  expect(loadGolfRound()).toBeNull();
});

test("a match of another recording stays", () => {
  runInFile();
  const yesterday = newMatch("football", T0 - 24 * 60 * MIN);
  saveMatch(yesterday);
  forgetMatchOfRunInFile(T0 + 41 * MIN);
  expect(loadMatch()).toEqual(yesterday);
});

test("with no run in the file nothing goes", () => {
  const match = newMatch("football", T0);
  saveMatch(match);
  forgetMatchOfRunInFile(T0 + MIN);
  expect(loadMatch()).toEqual(match);
});

test("a score typed on an end card that found no match is kept at «Save»", async () => {
  const finished: Track = {
    ...emptyTrack(),
    fixes: [fix(T0 + MIN), fix(T0 + 40 * MIN, 80)],
  };
  // Opened at 20:05, long after the run: the match begins at its first fix.
  const end = await renderHook(() =>
    useMatchUnderWay("football", finished, () => T0 + 120 * MIN),
  );
  expect(end.result.current[0].startedMs).toBe(T0 + MIN);
  await act(async () =>
    end.result.current[1]((m) => changeScore(changeScore(m, "us", 1), "us", 1)),
  );
  await end.unmount();
  const times = finished.fixes.map((f) => ({ time_ms: f.timeMs }));
  expect(keepMatchOfRun(3, "run-9", "football", times, T0 + 121 * MIN)).toBe(true);
  expect(loadMatchOutbox()[0].request.score_us).toBe(2);
});
