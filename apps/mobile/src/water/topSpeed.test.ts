/**
 * The top speed held ten seconds (TASK-533, the user's choice of
 * 2026-12-02), on made-up tracks: a gust held counts, a jump of the GPS
 * does not, a pause is no speed.
 */
import type { TrackFix } from "../navigation/trackRecorder";
import { BEACH, START_MS, trackOf, withDistance } from "./fakeTrack";
import { MAX_WATER_MPS, TOP_SPEED_HOLD_MS, topSpeedMps } from "./topSpeed";

test("it is held ten seconds", () => {
  expect(TOP_SPEED_HOLD_MS).toBe(10_000);
});

test("no top speed before ten seconds of track", () => {
  expect(topSpeedMps(trackOf([]))).toBeNull();
  expect(topSpeedMps(trackOf([{ mps: 6, seconds: 9 }]))).toBeNull();
  expect(topSpeedMps(trackOf([{ mps: 6, seconds: 10 }]))).toBeCloseTo(6, 1);
});

test("at a steady speed, the top speed is that speed", () => {
  expect(topSpeedMps(trackOf([{ mps: 5, seconds: 120 }]))).toBeCloseTo(5, 1);
});

test("a gust held ten seconds is the top speed", () => {
  const track = trackOf([
    { mps: 4, seconds: 60 },
    { mps: 9, seconds: 10 },
    { mps: 4, seconds: 60 },
  ]);
  expect(topSpeedMps(track)).toBeCloseTo(9, 1);
});

test("a gust of four seconds is not: the best ten seconds around it are", () => {
  const track = trackOf([
    { mps: 4, seconds: 60 },
    { mps: 9, seconds: 4 },
    { mps: 4, seconds: 60 },
  ]);
  // Four seconds at 9 and six at 4: 60 metres in ten seconds.
  expect(topSpeedMps(track)).toBeCloseTo(6, 1);
});

test("a jump of the GPS does not make it", () => {
  const steady = trackOf([{ mps: 5, seconds: 60 }]);
  // One fix thrown 400 metres east, and back the second after.
  const fixes: TrackFix[] = steady.fixes.map((fix, index) =>
    index === 30 ? { ...fix, point: [fix.point[0], fix.point[1] + 0.005] } : fix,
  );
  const jumped = withDistance(fixes);
  expect(jumped.distanceM).toBeGreaterThan(steady.distanceM + 700);
  expect(topSpeedMps(jumped)).toBeCloseTo(5, 1);
  // Never above what a boat can do.
  expect(topSpeedMps(jumped) ?? 0).toBeLessThan(MAX_WATER_MPS);
});

test("a pause is no speed, and nothing is held across it", () => {
  // Six seconds fast, a minute ashore, six seconds fast: never ten in a row.
  const before = trackOf([{ mps: 8, seconds: 6 }]);
  const last = before.fixes[before.fixes.length - 1];
  const after: TrackFix[] = Array.from({ length: 7 }, (_, second) => ({
    point: [last.point[0] + (second * 8) / 111_195, last.point[1]],
    timeMs: last.timeMs + 60_000 + second * 1000,
    accuracyM: 4,
    ...(second === 0 ? { gap: true as const } : {}),
  }));
  const track = withDistance(
    [...before.fixes, ...after],
    [{ fromMs: last.timeMs, toMs: last.timeMs + 60_000 }],
  );
  expect(topSpeedMps(track)).toBeNull();
});

test("fixes that stop coming hold nothing", () => {
  // Two fixes twenty seconds apart, 160 metres: a hole, not a speed held.
  const track = withDistance([
    { point: BEACH, timeMs: START_MS, accuracyM: 4 },
    {
      point: [BEACH[0] + 160 / 111_195, BEACH[1]],
      timeMs: START_MS + 20_000,
      accuracyM: 4,
    },
  ]);
  expect(topSpeedMps(track)).toBeNull();
});

test("a shorter hold can be asked: a wave's three seconds", () => {
  const track = trackOf([
    { mps: 1, seconds: 30 },
    { mps: 7, seconds: 5 },
    { mps: 1, seconds: 30 },
  ]);
  expect(topSpeedMps(track, 3_000)).toBeCloseTo(7, 1);
  expect(topSpeedMps(track)).toBeCloseTo(4, 1);
});
