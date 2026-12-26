import { Alert, type AlertButton } from "react-native";

import { stopFreeRun } from "../match/endWithoutGps";
import { NO_LIVE_RUN, publishLiveRun } from "../navigation/liveRun";
import { emptyTrack, type Track, type TrackFix } from "../navigation/trackRecorder";
import { loadRun, saveRun } from "../navigation/trackStore";
import { golfPutt, golfStroke, type GolfUnderWay, newGolfRound } from "./golfState";
import { loadGolfRound, saveGolfRound } from "./golfStore";
import { askGolfWithoutGps, GOLF_WITHOUT_GPS, golfWithoutLine } from "./golfWithoutGps";

// TASK-552 part C10: «Stop» on a round of golf the GPS drew no line for
// went back to the first page without a word. Now the player is asked.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;
const STOP = T0 + 70 * MIN;

function fix(atMs: number, northM = 0): TrackFix {
  return { point: [46.0122 + northM / 111_195, 11.2986], timeMs: atMs, accuracyM: 5 };
}

const withFixes = (...fixes: TrackFix[]): Track => ({ ...emptyTrack(), fixes });

/** The recording as the screen has it. */
function live(track: Track) {
  publishLiveRun({ free: { status: "running", track, position: null } });
}

/** Two strokes and a putt on the first hole, in the screen's file. */
function played(): GolfUnderWay {
  const round = golfPutt(golfStroke(golfStroke(newGolfRound(T0, 9))));
  saveGolfRound(round);
  return round;
}

let endRun: jest.Mock<{ line: true } | null, []>;
let clear: jest.Mock<void, []>;
const stop = () => stopFreeRun(endRun, clear, Date.now(), undefined, "golf");

beforeEach(() => {
  files.clear();
  publishLiveRun(NO_LIVE_RUN);
  live(emptyTrack());
  jest.spyOn(Date, "now").mockReturnValue(STOP);
  endRun = jest.fn(() => null);
  clear = jest.fn();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("a round with strokes and no line: the player is asked, nothing is touched", () => {
  const round = played();
  expect(stop().kind).toBe("ask");
  expect(endRun).not.toHaveBeenCalled();
  expect(clear).not.toHaveBeenCalled();
  expect(loadGolfRound()).toEqual(round);
});

test("one fix is still no line", () => {
  played();
  live(withFixes(fix(T0 + MIN)));
  expect(stop().kind).toBe("ask");
});

test("no stroke, or no round at all: nothing is asked, as before", () => {
  expect(stop()).toEqual({ kind: "choose" });
  saveGolfRound(newGolfRound(T0, 18));
  expect(stop()).toEqual({ kind: "choose" });
  expect(endRun).toHaveBeenCalledTimes(2);
});

test("a round with a line has its own end", () => {
  const round = played();
  live(withFixes(fix(T0 + MIN), fix(T0 + 2 * MIN, 30)));
  endRun.mockReturnValue({ line: true });
  expect(stop()).toEqual({ kind: "end", run: { line: true } });
  expect(loadGolfRound()).toEqual(round);
});

test("a line walked before the first tee counts: the round is saved with it", () => {
  played();
  live(withFixes(fix(T0 - 9 * MIN), fix(T0 - MIN, 300)));
  endRun.mockReturnValue({ line: true });
  expect(stop().kind).toBe("end");
});

test("another sport never asks for the round left in the file", () => {
  const round = played();
  expect(stopFreeRun(endRun, clear, STOP, emptyTrack(), "running")).toEqual({
    kind: "choose",
  });
  expect(loadGolfRound()).toEqual(round);
});

test("«Resume» twice in a row: asked each time, the round and the recording go on", () => {
  const round = played();
  expect(stop().kind).toBe("ask");
  expect(stop().kind).toBe("ask");
  expect(endRun).not.toHaveBeenCalled();
  expect(loadGolfRound()).toEqual(round);
  // It goes on with one more stroke, then the GPS comes: its own end.
  saveGolfRound(golfStroke(round));
  live(withFixes(fix(STOP + MIN), fix(STOP + 2 * MIN, 30)));
  endRun.mockReturnValue({ line: true });
  expect(stop().kind).toBe("end");
  expect(loadGolfRound()?.holes[0].strokes).toBe(4);
});

test("«Discard» lets the round and the recording go", () => {
  played();
  const asked = stop();
  expect(asked.kind === "ask" && asked.discard()).toEqual({ kind: "choose" });
  expect(endRun).toHaveBeenCalledTimes(1);
  expect(clear).toHaveBeenCalledTimes(1);
  expect(loadGolfRound()).toBeNull();
});

test("«Discard» leaves an older run with a line for its own end", () => {
  played();
  const asked = stop();
  endRun.mockReturnValue({ line: true });
  expect(asked.kind === "ask" && asked.discard()).toEqual({ kind: "choose" });
  expect(clear).not.toHaveBeenCalled();
  expect(loadGolfRound()).toBeNull();
});

test("the GPS comes while the question is open: «Discard» goes to the end, the round is kept", () => {
  const round = played();
  const asked = stop();
  live(withFixes(fix(STOP + 1_000), fix(STOP + 9_000, 30)));
  endRun.mockReturnValue({ line: true });
  expect(asked.kind === "ask" && asked.discard()).toEqual({
    kind: "end",
    run: { line: true },
  });
  expect(clear).not.toHaveBeenCalled();
  expect(loadGolfRound()).toEqual(round);
});

test("the app closed with the question open: the round is still in its file", () => {
  const round = played();
  stop();
  // Opened again: nothing in memory, only the files.
  publishLiveRun(NO_LIVE_RUN);
  jest.isolateModules(() => {
    const again = jest.requireActual<typeof import("./golfStore")>("./golfStore");
    expect(again.loadGolfRound()).toEqual(round);
  });
});

describe("the position refused, the live track empty: the file says", () => {
  function runInFile(...fixes: TrackFix[]) {
    saveRun({
      version: 1,
      route: [],
      track: { fixes, distanceM: 300 },
      status: "running",
    });
    expect(loadRun()?.track.fixes).toHaveLength(fixes.length);
  }

  test("the round's own run has a line: nothing to ask", () => {
    played();
    runInFile(fix(T0 + MIN), fix(T0 + 20 * MIN, 300));
    expect(golfWithoutLine(STOP, emptyTrack())).toBeNull();
  });

  test("an older run's line is not the round's", () => {
    played();
    runInFile(fix(T0 - 60 * MIN), fix(T0 - 20 * MIN, 300));
    expect(golfWithoutLine(STOP, emptyTrack())).not.toBeNull();
  });
});

test("the question: «Resume» does nothing, «Discard» calls back, no other way out", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const onDiscard = jest.fn();
  askGolfWithoutGps(onDiscard);
  const [title, message, buttons, options] = alert.mock.calls[0];
  expect([title, message]).toEqual(["", GOLF_WITHOUT_GPS]);
  expect(options).toEqual({ cancelable: false });
  const [resume, discard] = buttons as AlertButton[];
  expect([resume.text, discard.text]).toEqual(["Resume", "Discard"]);
  resume.onPress?.();
  expect(onDiscard).not.toHaveBeenCalled();
  discard.onPress?.();
  expect(onDiscard).toHaveBeenCalledTimes(1);
});
