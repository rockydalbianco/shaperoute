import type { LatLon } from "@shaperoute/shared-types";

import { runSpan } from "../match/runSpan";
import { FREE_ROUTE } from "./freeRun";
import { emptyTrack, type TrackFix } from "./trackRecorder";
import {
  clearRun,
  endRecording,
  goOnNextStart,
  loadRun,
  RESUME_WITHIN_MS,
  saveRun,
  startRun,
} from "./trackStore";

// TASK-700: «Stop», a long lunch, «Keep running»: the recording started
// again from 0 km and its first fix wrote over the morning. The button goes
// on with the run whatever the time stopped; a new «Start» does not.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;
const LATE = T0 + 40 * MIN + RESUME_WITHIN_MS + 10 * MIN;
const START: LatLon = [46.0122, 11.2986];
const ROUTE: LatLon[] = [START, [START[0] + 0.005, START[1]], START];

function fix(atMs: number, northM = 0): TrackFix {
  return { point: [START[0] + northM / 111_195, START[1]], timeMs: atMs, accuracyM: 5 };
}

/** A morning recorded from T0 + 1 min to T0 + 40 min, then «Stop». */
function morning(route: LatLon[] = FREE_ROUTE): void {
  const run = startRun(route, T0);
  run.onFix(fix(T0 + MIN), false);
  run.onFix(fix(T0 + 40 * MIN, 80), false);
  run.stop();
}

beforeEach(() => {
  files.clear();
  clearRun();
});

test.each([
  ["without a route", FREE_ROUTE],
  ["along a route", ROUTE],
])("«Keep running» long after «Stop» goes on with the run, %s", (_name, route) => {
  morning(route);
  goOnNextStart();
  const run = startRun(route, LATE);
  expect(run.track().fixes).toHaveLength(2);
  // The time stopped is a pause, not distance.
  expect(run.track().pauses?.at(-1)?.fromMs).toBe(T0 + 40 * MIN);
  run.onFix(fix(LATE + 1000, 90), false);
  expect(loadRun()?.track.fixes.map((f) => f.timeMs)).toEqual([
    T0 + MIN,
    T0 + 40 * MIN,
    LATE + 1000,
  ]);
});

test("a new «Start» that long after starts a new run, as before", () => {
  morning();
  expect(startRun(FREE_ROUTE, LATE).track().fixes).toHaveLength(0);
});

test("the match of the run goes on with it, decided the same way", () => {
  morning();
  expect(runSpan(emptyTrack(), LATE)).toEqual([null, null]);
  goOnNextStart();
  expect(runSpan(emptyTrack(), LATE)).toEqual([T0 + MIN, LATE]);
});

test("«Keep running» counts for one start only", () => {
  morning();
  goOnNextStart();
  startRun(FREE_ROUTE, LATE).stop();
  expect(startRun(FREE_ROUTE, LATE + 60 * MIN).track().fixes).toHaveLength(0);
});

test("a start that never came (the position refused, then «Stop») leaves nothing to go on with", () => {
  morning();
  goOnNextStart();
  // The run screen ends without a recorder: «Stop» on «denied».
  endRecording();
  expect(startRun(FREE_ROUTE, LATE).track().fixes).toHaveLength(0);
});

test("«Discard» takes «Keep running» away too", () => {
  morning();
  const saved = loadRun();
  goOnNextStart();
  clearRun();
  // The same run back in the file (another copy of it): no longer asked.
  if (saved !== null) {
    saveRun(saved);
  }
  expect(startRun(FREE_ROUTE, LATE).track().fixes).toHaveLength(0);
});

test("«Keep running» on one run does not carry to another one in the file", () => {
  morning();
  goOnNextStart();
  // Another run in the file before the start (another opening of the app).
  const other = startRun(FREE_ROUTE, T0 + 300 * MIN);
  other.onFix(fix(T0 + 301 * MIN), false);
  other.onFix(fix(T0 + 302 * MIN, 50), false);
  other.stop();
  expect(
    startRun(FREE_ROUTE, T0 + 302 * MIN + RESUME_WITHIN_MS + 1).track().fixes,
  ).toHaveLength(0);
});

test("«Keep running» on a run no longer in the file writes it back, then goes on with it", () => {
  morning();
  const card = loadRun();
  // Another recording took the file (a start that skipped the end), then
  // «Done» cleared it: the card holds the only copy of the morning.
  clearRun();
  if (card === null) {
    throw new Error("no morning");
  }
  goOnNextStart(card);
  expect(loadRun()?.track.fixes).toHaveLength(2);
  const run = startRun(FREE_ROUTE, LATE);
  expect(run.track().fixes.map((f) => f.timeMs)).toEqual([T0 + MIN, T0 + 40 * MIN]);
});

test("«Keep running» on the run in the file leaves the file as it is", () => {
  morning();
  const card = loadRun();
  const before = files.get(
    [...files.keys()].find((k) => k.endsWith("current-run.json")) ?? "",
  );
  if (card === null) {
    throw new Error("no morning");
  }
  goOnNextStart(card);
  expect(
    files.get([...files.keys()].find((k) => k.endsWith("current-run.json")) ?? ""),
  ).toBe(before);
});
