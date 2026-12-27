/// <reference types="node" />

/**
 * Whether an activity that can have a live is under way (TASK-592 part
 * G1-8), with the real files: a live left by an app closed in the middle of
 * it waits for it (`useLiveEnds.ts`). A screen that feeds a live and is not
 * in the list here would have its live ended while it goes on.
 */
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";

import { newWorkout } from "../gym/workout";
import { saveWorkout } from "../gym/workoutStore";
import { controlRun, runControl } from "../navigation/runControl";
import { addFix, emptyTrack } from "../navigation/trackRecorder";
import { clearRun, type RunStatus, saveRun, startRun } from "../navigation/trackStore";
import { newPoolSwim } from "../pool/poolSwim";
import { savePoolSwim } from "../pool/poolStore";
import { activityGoesOn } from "./activityGoesOn";

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const T0 = Date.parse("2026-12-26T10:00:00Z");
const HOUR = 3600 * 1000;

function kept(status: RunStatus): void {
  let track = emptyTrack();
  for (const s of [0, 10, 20]) {
    const point: [number, number] = [46 + s / 10_000, 11.1];
    track = addFix(track, { point, timeMs: T0 + s * 1000, accuracyM: 5 });
  }
  saveRun({ version: 1, route: [], track, status });
}

beforeEach(() => {
  jest.useFakeTimers({ now: T0 + 60_000 });
  files.clear();
});

afterEach(() => {
  jest.useRealTimers();
});

test("nothing recorded, nothing kept: none", () => {
  expect(activityGoesOn()).toBe(false);
});

test("a run left halfway, for the two hours it opens again in; not one that ended", () => {
  kept("running");
  expect(activityGoesOn()).toBe(true);
  jest.setSystemTime(T0 + 20_000 + 2 * HOUR);
  expect(activityGoesOn()).toBe(true);
  jest.setSystemTime(T0 + 20_001 + 2 * HOUR);
  expect(activityGoesOn()).toBe(false);
  jest.setSystemTime(T0 + 60_000);
  for (const status of ["stopped", "arrived"] as const) {
    kept(status);
    expect(activityGoesOn()).toBe(false);
  }
  clearRun();
  expect(activityGoesOn()).toBe(false);
});

test("a run being recorded, also in a pause longer than that", () => {
  const recorder = startRun([], Date.now());
  const session = controlRun(recorder, { onChange: () => {}, say: () => {} });
  expect(runControl().phase).toBe("countdown");
  expect(activityGoesOn()).toBe(true);
  kept("running");
  jest.setSystemTime(T0 + 5 * HOUR);
  expect(activityGoesOn()).toBe(true);
  session.end();
  expect(activityGoesOn()).toBe(false);
  recorder.stop();
});

test("a workout at the gym and a swim in a pool, until they end or are discarded", () => {
  const workout = newWorkout("w", T0);
  const swim = newPoolSwim("s", 25, T0);
  for (const [on, ended, discarded] of [
    [
      () => saveWorkout(workout),
      () => saveWorkout({ ...workout, endedMs: T0 + HOUR }),
      () => saveWorkout(null),
    ],
    [
      () => savePoolSwim(swim),
      () => savePoolSwim({ ...swim, endedMs: T0 + HOUR }),
      () => savePoolSwim(null),
    ],
  ]) {
    for (const over of [ended, discarded]) {
      on();
      expect(activityGoesOn()).toBe(true);
      over();
      expect(activityGoesOn()).toBe(false);
    }
  }
});

test("asked of one recording, another one that goes on does not count", () => {
  const one = {
    track: () => kept("running"),
    gym: () => saveWorkout(newWorkout("w", T0)),
    pool: () => savePoolSwim(newPoolSwim("s", 25, T0)),
  };
  const all = Object.keys(one) as (keyof typeof one)[];
  for (const on of all) {
    files.clear();
    one[on]();
    expect(all.filter((of) => activityGoesOn(of))).toEqual([on]);
    // A live of before this was written waits for any.
    expect(activityGoesOn()).toBe(true);
  }
});

const SRC = join(__dirname, "..");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

test("every screen that feeds a live is thought of, and says which recording it is", () => {
  const feeds: Record<string, string> = {};
  for (const path of sourceFiles(SRC)) {
    const call = /(?<!function )useLiveShare(?:(Feed)|Numbers)\(\s*(?:"(\w+)")?/.exec(
      readFileSync(path, "utf-8"),
    );
    if (call !== null) {
      const name = relative(SRC, path).split(sep).join("/");
      feeds[name] = call[1] === "Feed" ? "track" : call[2];
    }
  }
  // A new one here: what keeps its activity goes in `activityGoesOn`.
  expect(feeds).toEqual({
    "gym/WorkoutBar.tsx": "gym",
    "gym/WorkoutScreen.tsx": "gym",
    "match/play/PlayRun.tsx": "track",
    "pool/PoolSwimScreen.tsx": "pool",
    "screens/RunDashboard.tsx": "track",
  });
});
