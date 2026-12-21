import { readFileSync } from "fs";
import { join } from "path";

import type { LatLon } from "@shaperoute/shared-types";

import { metresBetween } from "../map/coordinates";
import { walkFixes } from "./growingTrack";
import { CLIMB_STEP_M, climbM, splits, unitTimesMs } from "./runMetrics";
import { lastKmS } from "./runStats";
import {
  addFix,
  emptyTrack,
  leaveTrack,
  pauseTrack,
  resumeTrack,
  stepAt,
  type Track,
  type TrackFix,
} from "./trackRecorder";

/*
 * TASK-504: the numbers that read every fix go on from where they stopped
 * as the run grows. Here, against the walk from the first fix as it was
 * before (kept below as the reference), on two real routes of `samples/`
 * run fix by fix, with pauses of every kind: the same answer, to the bit,
 * after every fix.
 */

/** `climbM` as it was before TASK-504: every fix, each time. */
function climbBefore(track: Track): number | null {
  let from: number | null = null;
  let climbed = 0;
  for (const fix of track.fixes) {
    const height = fix.altitudeM;
    if (height === undefined || height === null || !Number.isFinite(height)) {
      continue;
    }
    if (from === null) {
      from = height;
    } else if (height - from >= CLIMB_STEP_M) {
      climbed += height - from;
      from = height;
    } else if (from - height >= CLIMB_STEP_M) {
      from = height;
    }
  }
  return from === null ? null : climbed;
}

/** `unitTimesMs` as it was before TASK-504. */
function unitTimesBefore(track: Track, unitM: number): number[] {
  const times: number[] = [];
  let metres = 0;
  let ms = 0;
  for (let i = 1; i < track.fixes.length; i += 1) {
    const step = stepAt(track, i);
    while (step.metres > 0 && metres + step.metres >= (times.length + 1) * unitM) {
      const share = ((times.length + 1) * unitM - metres) / step.metres;
      times.push(ms + share * step.ms);
    }
    metres += step.metres;
    ms += step.ms;
  }
  return times;
}

/** The points of a route in `samples/` (engine output, GPX 1.1). */
function samplePoints(name: string): LatLon[] {
  const gpx = readFileSync(join(__dirname, "../../../../samples", name), "utf8");
  return [...gpx.matchAll(/lat="([-\d.]+)" lon="([-\d.]+)"/g)].map((m): LatLon => [
    Number(m[1]),
    Number(m[2]),
  ]);
}

/** A small seeded random, so every run of the test is the same run. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** The route walked as a phone would give it: a fix every ~6 m, a second
 * or two apart, its height wandering over hills, now and then one fix too
 * poor to keep or a step back of the clock. */
function fixesAlong(route: LatLon[], seed: number): TrackFix[] {
  const random = seeded(seed);
  const fixes: TrackFix[] = [];
  let timeMs = 1_764_000_000_000;
  let height = 200;
  let along = 0;
  for (let i = 1; i < route.length; i += 1) {
    const [a, b] = [route[i - 1], route[i]];
    const length = metresBetween(a, b);
    for (; along < length; along += 5.5 + random() * 2) {
      const share = along / length;
      timeMs += 1000 + Math.round(random() * 900);
      height += (random() - 0.47) * 1.6 + Math.sin(fixes.length / 300) * 0.4;
      const odd = random();
      fixes.push({
        point: [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share],
        timeMs: odd < 0.003 ? timeMs - 5000 : timeMs,
        accuracyM: odd > 0.996 ? 80 : 4 + random() * 6,
        altitudeM: odd > 0.99 && odd <= 0.996 ? null : height,
      });
    }
    along -= length;
  }
  return fixes;
}

type Check = (track: Track) => void;

/** Every number against its reference, on `track`. */
const same: Check = (track) => {
  expect(climbM(track)).toBe(climbBefore(track));
  for (const unitM of [1000, 1609.344, 500]) {
    const before = unitTimesBefore(track, unitM);
    expect(unitTimesMs(track, unitM)).toEqual(before);
  }
  const km = unitTimesBefore(track, 1000);
  expect(lastKmS(track, 1000)).toBe(
    km.length === 0
      ? null
      : (km[km.length - 1] - (km.length === 1 ? 0 : km[km.length - 2])) / 1000,
  );
  expect(splits(track).map((split) => split.seconds)).toEqual(
    km.map((time, index) => (time - (index === 0 ? 0 : km[index - 1])) / 1000),
  );
};

/** The new numbers of `track`, as the run screen asks for them at each
 * fix: so the walks go on one fix at a time. */
const ask: Check = (track) => {
  climbM(track);
  for (const unitM of [1000, 1609.344, 500]) {
    unitTimesMs(track, unitM);
  }
};

/** The run of `fixes`, fix by fix, with pauses of the runner's, by
 * standing still, and of the app away. Its numbers are asked for after
 * every fix; `check` (against the walk from the first fix, which is slow)
 * after the first 200, every 100th, the three after each pause, and the
 * last. */
function run(fixes: TrackFix[], check: Check): Track {
  let track = emptyTrack();
  let paused = -10;
  fixes.forEach((fix, i) => {
    const before = track.pauses;
    if (i % 997 === 400) {
      track = pauseTrack(track, fix.timeMs - 500);
    } else if (i % 997 === 430) {
      track = resumeTrack(track, fix.timeMs - 200);
    } else if (i % 1301 === 700) {
      track = pauseTrack(track, fix.timeMs - 800, true);
    } else if (i % 1777 === 1000) {
      track = leaveTrack(track, fix.timeMs - 300);
    }
    track = addFix(track, fix);
    if (track.pauses !== before) {
      paused = i;
    }
    ask(track);
    if (i < 200 || i % 100 === 0 || i - paused <= 3 || i === fixes.length - 1) {
      check(track);
    }
  });
  return track;
}

describe("the numbers of a run, fix by fix (TASK-504)", () => {
  it.each([
    ["TASK-206_circle_20km_trento_v1.gpx", 1],
    ["TASK-064_dog_15km_levico_v1.gpx", 2],
  ])(
    "are the same as walked from the first fix on %s",
    (name, seed) => {
      const fixes = fixesAlong(samplePoints(name), seed);
      // A real outing: thousands of fixes, more than an hour of a run.
      expect(fixes.length).toBeGreaterThan(1900);
      const track = run(fixes, same);
      expect(track.fixes.length).toBeGreaterThan(1900);
      expect(track.pauses?.length).toBeGreaterThan(2);
      expect(unitTimesMs(track, 1000).length).toBeGreaterThan(10);
      expect(climbM(track)).toBeGreaterThan(0);
      // The walk from the first fix is the slow part: room for a busy CI.
    },
    15_000,
  );

  it("are the same for a track that is not the last one walked", () => {
    const fixes = fixesAlong(samplePoints("TASK-064_dog_15km_levico_v1.gpx"), 3);
    const whole = run(fixes, () => {});
    same(whole);
    // The same run cut short, then fixes taken out in the middle, then a
    // fix put back different at the end: the walk starts again each time.
    const short = { ...whole, fixes: whole.fixes.slice(0, 900) };
    same(short);
    const holed = {
      ...whole,
      fixes: [...whole.fixes.slice(0, 300), ...whole.fixes.slice(320)],
    };
    same(holed);
    const other = {
      ...whole,
      fixes: [...whole.fixes.slice(0, -1), { ...whole.fixes[whole.fixes.length - 1] }],
    };
    same(other);
    // Pauses changed and nothing else: every step after them takes another time.
    same({ ...whole, pauses: [] });
    same({ ...whole, pauses: undefined });
    same(whole);
    // A list grown in place keeps its fixes where they were.
    const grown: Track = { ...whole, fixes: whole.fixes.slice(0, 500) };
    same(grown);
    grown.fixes.push(...whole.fixes.slice(500, 520));
    same(grown);
  });

  it("are null and empty with no fix, and with no height", () => {
    same(emptyTrack());
    const flat = fixesAlong(samplePoints("TASK-064_dog_15km_levico_v1.gpx"), 4)
      .slice(0, 300)
      .map((fix) => ({ ...fix, altitudeM: null }));
    run(flat, same);
    expect(climbM(run(flat, () => {}))).toBeNull();
  });

  it("does not hand out the list it goes on with", () => {
    const track = run(
      fixesAlong(samplePoints("TASK-064_dog_15km_levico_v1.gpx"), 5),
      () => {},
    );
    const times = unitTimesMs(track, 1000);
    times.length = 0;
    expect(unitTimesMs(track, 1000)).toEqual(unitTimesBefore(track, 1000));
  });
});

describe("walkFixes", () => {
  const fix = (i: number): TrackFix => ({
    point: [46 + i * 0.0001, 11],
    timeMs: i * 1000,
    accuracyM: 5,
  });

  it("steps only the fixes added since the last walk", () => {
    const stepped: number[] = [];
    const walk = (track: Track) =>
      walkFixes(
        track,
        "count",
        () => ({ n: 0 }),
        (state, i) => {
          stepped.push(i);
          state.n += 1;
        },
      ).n;
    let track = emptyTrack();
    for (let i = 0; i < 3600; i += 1) {
      track = addFix(track, fix(i));
    }
    expect(walk(track)).toBe(3600);
    stepped.length = 0;
    track = addFix(track, fix(3600));
    expect(walk(track)).toBe(3601);
    expect(stepped).toEqual([3600]);
    // The same track again: nothing to step.
    stepped.length = 0;
    expect(walk(track)).toBe(3601);
    expect(stepped).toEqual([]);
    // A pause: every fix again.
    stepped.length = 0;
    track = pauseTrack(track, 3600_500);
    expect(walk(track)).toBe(3601);
    expect(stepped.length).toBe(3601);
  });

  it("keeps the walks of two runs apart", () => {
    const a = addFix(addFix(emptyTrack(), fix(0)), fix(1));
    const b = addFix(emptyTrack(), fix(5));
    const count = (track: Track) =>
      walkFixes(
        track,
        "count",
        () => ({ n: 0 }),
        (state) => {
          state.n += 1;
        },
      ).n;
    expect(count(a)).toBe(2);
    expect(count(b)).toBe(1);
    expect(count(a)).toBe(2);
  });
});
