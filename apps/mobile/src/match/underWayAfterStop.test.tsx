import { renderHook } from "@testing-library/react-native";

import { useGolfUnderWay } from "../golf/GolfLive";
import { newGolfRound } from "../golf/golfState";
import { loadGolfRound, saveGolfRound } from "../golf/golfStore";
import { FREE_ROUTE } from "../navigation/freeRun";
import { emptyTrack, type TrackFix } from "../navigation/trackRecorder";
import { clearRun, RESUME_WITHIN_MS, startRun } from "../navigation/trackStore";
import { useBasketUnderWay } from "./BasketLive";
import { newBasket } from "./basketState";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { useMatchUnderWay } from "./MatchLive";
import { newMatch, whistle } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { useTennisUnderWay } from "./TennisLive";
import { newTennis } from "./tennisState";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";

// TASK-700: «Stop», then «Keep running», reopened a match at 0–0. The
// screen of the match opens before the recorder starts, over an empty
// track: it must find the match of the recording in the file all the same.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;

function fix(atMs: number, northM = 0): TrackFix {
  return { point: [46.0122 + northM / 111_195, 11.2986], timeMs: atMs, accuracyM: 5 };
}

/** A recording without a route from T0 + 1 min to `lastMs`, then «Stop». */
function stoppedRun(lastMs: number): void {
  const run = startRun(FREE_ROUTE, T0);
  run.onFix(fix(T0 + MIN), false);
  run.onFix(fix(lastMs, 80), false);
  run.stop();
}

/** A recording without a route the app was closed during, last fix at
 * `lastMs`. */
function runningRun(lastMs: number): void {
  const run = startRun(FREE_ROUTE, T0);
  run.onFix(fix(T0 + MIN), false);
  run.leave(lastMs);
  run.onFix(fix(lastMs, 80), false);
}

beforeEach(() => {
  files.clear();
});

const at = (ms: number) => () => ms;

describe("football", () => {
  const kept = () => whistle(newMatch("football", T0), T0 + 2 * MIN);

  test("«Keep running» after «Stop» goes on with the match, not a new one", async () => {
    saveMatch(kept());
    stoppedRun(T0 + 40 * MIN);
    const view = await renderHook(() =>
      useMatchUnderWay("football", emptyTrack(), at(T0 + 41 * MIN)),
    );
    expect(view.result.current[0].startedMs).toBe(T0);
    expect(view.result.current[0].halves).toHaveLength(1);
    expect(loadMatch()?.startedMs).toBe(T0);
  });

  test("an app opened again in the middle goes on with the match", async () => {
    saveMatch(kept());
    runningRun(T0 + 20 * MIN);
    const view = await renderHook(() =>
      useMatchUnderWay("football", emptyTrack(), at(T0 + 25 * MIN)),
    );
    expect(view.result.current[0].startedMs).toBe(T0);
  });

  test("exactly 30 minutes after the last fix it still goes on", async () => {
    saveMatch(kept());
    stoppedRun(T0 + 40 * MIN);
    const now = T0 + 40 * MIN + RESUME_WITHIN_MS;
    const view = await renderHook(() =>
      useMatchUnderWay("football", emptyTrack(), at(now)),
    );
    expect(view.result.current[0].startedMs).toBe(T0);
  });

  test("a match of an older recording is not taken for this one", async () => {
    // The match in the file is of yesterday; the run in the file is today's.
    const yesterday = T0 - 24 * 60 * MIN;
    saveMatch(whistle(newMatch("football", yesterday), yesterday + MIN));
    stoppedRun(T0 + 40 * MIN);
    const view = await renderHook(() =>
      useMatchUnderWay("football", emptyTrack(), at(T0 + 41 * MIN)),
    );
    expect(view.result.current[0].startedMs).toBe(T0 + 41 * MIN);
    expect(view.result.current[0].halves).toHaveLength(0);
  });

  test("a recording the recorder would not go on with starts a new match", async () => {
    saveMatch(kept());
    stoppedRun(T0 + 40 * MIN);
    const now = T0 + 40 * MIN + RESUME_WITHIN_MS + 1;
    const view = await renderHook(() =>
      useMatchUnderWay("football", emptyTrack(), at(now)),
    );
    expect(view.result.current[0].startedMs).toBe(now);
  });

  test("with no run in the file, a match just begun is kept as before", async () => {
    saveMatch(kept());
    clearRun();
    const view = await renderHook(() =>
      useMatchUnderWay("football", emptyTrack(), at(T0 + 3 * MIN)),
    );
    expect(view.result.current[0].startedMs).toBe(T0);
  });
});

test("basketball goes on after «Stop» and «Keep running»", async () => {
  saveCourtMatch(newBasket(T0));
  stoppedRun(T0 + 40 * MIN);
  const view = await renderHook(() =>
    useBasketUnderWay(emptyTrack(), at(T0 + 41 * MIN)),
  );
  expect(view.result.current[0].startedMs).toBe(T0);
  expect(loadCourtMatch()?.startedMs).toBe(T0);
});

test.each(["tennis", "padel"] as const)(
  "%s goes on after «Stop» and «Keep running»",
  async (sport) => {
    saveTennisMatch(newTennis(sport, T0));
    stoppedRun(T0 + 40 * MIN);
    const view = await renderHook(() =>
      useTennisUnderWay(sport, emptyTrack(), at(T0 + 41 * MIN)),
    );
    expect(view.result.current[0].startedMs).toBe(T0);
    expect(loadTennisMatch()?.startedMs).toBe(T0);
  },
);

test("golf goes on after «Stop» and «Keep running»", async () => {
  saveGolfRound(newGolfRound(T0, 9));
  stoppedRun(T0 + 40 * MIN);
  const view = await renderHook(() => useGolfUnderWay(emptyTrack(), at(T0 + 41 * MIN)));
  expect(view.result.current[0]?.startedMs).toBe(T0);
  expect(loadGolfRound()?.startedMs).toBe(T0);
});

test("golf: a round begun after the last fix kept is found when the app opens again", async () => {
  // Fixes 10:00-10:02 on the tee, «Done» at 10:05, app closed, open at 10:08.
  const run = startRun(FREE_ROUTE, T0);
  run.onFix(fix(T0), false);
  run.leave(T0 + 2 * MIN);
  run.onFix(fix(T0 + 2 * MIN, 30), false);
  saveGolfRound(newGolfRound(T0 + 5 * MIN, 9));
  const view = await renderHook(() => useGolfUnderWay(emptyTrack(), at(T0 + 8 * MIN)));
  expect(view.result.current[0]?.startedMs).toBe(T0 + 5 * MIN);
});
