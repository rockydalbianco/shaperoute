/**
 * The waves of a surf session from its track (TASK-533, the user's choice
 * «Onde dalla traccia», 2026-12-02), on made-up tracks: paddling out is no
 * wave, a ride is one, a turn does not make it two.
 */
import type { TrackFix } from "../navigation/trackRecorder";
import { type Stretch, trackOf, withDistance } from "./fakeTrack";
import {
  surfSession,
  surfWaves,
  WAVE_MIN_M,
  WAVE_MIN_MPS,
  WAVE_MIN_MS,
} from "./surfWaves";

const PADDLE: Stretch = { mps: 1.2, seconds: 90 };
const WAIT: Stretch = { mps: 0.2, seconds: 120 };

test("a session of paddling and waiting has no wave", () => {
  expect(surfWaves(trackOf([]))).toEqual([]);
  const session = surfSession(trackOf([PADDLE, WAIT, PADDLE, WAIT]));
  expect(session.waves).toEqual([]);
  expect(session.longestM).toBeNull();
});

test("a sprint to catch a wave is still paddling", () => {
  expect(surfWaves(trackOf([PADDLE, { mps: 2.4, seconds: 8 }, WAIT]))).toEqual([]);
});

test("three rides are three waves, in their order, the longest known", () => {
  const session = surfSession(
    trackOf([
      PADDLE,
      WAIT,
      { mps: 5, seconds: 8 },
      PADDLE,
      WAIT,
      { mps: 6, seconds: 20 },
      PADDLE,
      { mps: 4, seconds: 6 },
      WAIT,
    ]),
  );
  expect(session.waves).toHaveLength(3);
  expect(session.waves.map((wave) => Math.round(wave.metres))).toEqual([40, 120, 24]);
  expect(session.waves.map((wave) => wave.ms)).toEqual([8_000, 20_000, 6_000]);
  expect(session.longestM).toBeCloseTo(120, 0);
  // In their order: each starts after the one before.
  const starts = session.waves.map((wave) => wave.startMs);
  expect([...starts].sort((a, b) => a - b)).toEqual(starts);
});

test("a ride too short, in seconds or in metres, is not a wave", () => {
  expect(WAVE_MIN_MPS).toBe(3);
  expect(WAVE_MIN_MS).toBe(4_000);
  expect(WAVE_MIN_M).toBe(15);
  // Three seconds at 6 m/s: fast, 18 metres, too short in time.
  expect(surfWaves(trackOf([PADDLE, { mps: 6, seconds: 3 }, WAIT]))).toEqual([]);
  // Four seconds at 3.2 m/s: long enough in time, under 15 metres.
  expect(surfWaves(trackOf([PADDLE, { mps: 3.2, seconds: 4 }, WAIT]))).toEqual([]);
  // Four seconds at 5 m/s: a wave.
  expect(surfWaves(trackOf([PADDLE, { mps: 5, seconds: 4 }, WAIT]))).toHaveLength(1);
});

test("a slow moment in a ride, a turn, does not make it two waves", () => {
  const waves = surfWaves(
    trackOf([
      WAIT,
      { mps: 6, seconds: 6 },
      { mps: 2, seconds: 2 },
      { mps: 6, seconds: 6 },
      WAIT,
    ]),
  );
  expect(waves).toHaveLength(1);
  // The slow moment is of the ride: 36 + 4 + 36 metres in 14 seconds.
  expect(waves[0].metres).toBeCloseTo(76, 0);
  expect(waves[0].ms).toBe(14_000);
});

test("a longer slow stretch between two rides makes them two", () => {
  const waves = surfWaves(
    trackOf([
      { mps: 6, seconds: 6 },
      { mps: 1, seconds: 5 },
      { mps: 6, seconds: 6 },
    ]),
  );
  expect(waves).toHaveLength(2);
  // The slow tail is not of the first wave.
  expect(waves[0].metres).toBeCloseTo(36, 0);
});

test("a jump of the GPS is not a wave, and ends the ride it falls in", () => {
  const steady = trackOf([WAIT, PADDLE]);
  const fixes: TrackFix[] = steady.fixes.map((fix, index) =>
    index === 150 ? { ...fix, point: [fix.point[0], fix.point[1] + 0.005] } : fix,
  );
  expect(surfWaves(withDistance(fixes))).toEqual([]);
});

test("the same track gives the same waves", () => {
  const stretches = [PADDLE, { mps: 5, seconds: 9 }, WAIT, { mps: 7, seconds: 12 }];
  expect(surfWaves(trackOf(stretches))).toEqual(surfWaves(trackOf(stretches)));
});
