import near from "@shaperoute/shared-types/fixtures/pitches.json";
import type { LatLon, Pitch, PitchCorner, Pitches } from "@shaperoute/shared-types";

import { fromPlane, toPlane } from "../mapdraw/plane";
import type { TrackFix } from "../navigation/trackRecorder";
import type { LiveHalf } from "./matchState";
import {
  frameOf,
  HEAT_COLUMNS,
  HEAT_ROWS,
  heatOf,
  MAX_STEP_MS,
  middleOf,
  onPitch,
  pitchOfMatch,
  weightedFixes,
} from "./pitchMap";

// The heat map of a match on its pitch (TASK-552 part B5b): the frame of
// the pitch, the zones weighted by time, the pitch chosen among those near.

const [ELEVEN, COURT] = (near as Pitches).pitches as [Pitch, Pitch];
const T0 = Date.UTC(2026, 11, 5, 18);

/** A point of `pitch` at `s` metres along its long side and `t` along its
 * short one, from the corner its frame starts at. */
function at(pitch: Pitch, s: number, t: number): LatLon {
  const frame = frameOf(pitch.corners);
  const x = frame.start[0] + s * frame.u[0] + t * frame.v[0];
  const y = frame.start[1] + s * frame.u[1] + t * frame.v[1];
  return fromPlane(frame.origin, [x, y]);
}

/** A fix every `stepS` seconds at each point. */
function fixes(points: LatLon[], stepS = 5, fromMs = T0): TrackFix[] {
  return points.map((point, i) => ({
    point,
    timeMs: fromMs + i * stepS * 1000,
    accuracyM: 5,
  }));
}

function repeat(point: LatLon, n: number): LatLon[] {
  return Array.from({ length: n }, () => point);
}

test("the frame has the long side first, its sides the pitch's", () => {
  const frame = frameOf(ELEVEN.corners);
  expect(frame.length).toBeCloseTo(100, 0);
  expect(frame.width).toBeCloseTo(64, 0);
  // Given with the short side first, the same frame.
  const [a, b, c, d] = ELEVEN.corners;
  const turned = frameOf([b, c, d, a] as PitchCorner[]);
  expect(turned.length).toBeCloseTo(100, 0);
  expect(turned.width).toBeCloseTo(64, 0);
});

test("the pitch is drawn as on the map, never as its mirror", () => {
  // The corners given the other way round: the frame turns so that `t`
  // is always to the left of `s`, as north is to the left of east.
  const [a, b, c, d] = ELEVEN.corners;
  for (const corners of [ELEVEN.corners, [a, d, c, b] as PitchCorner[]]) {
    const frame = frameOf(corners);
    expect(frame.u[0] * frame.v[1] - frame.u[1] * frame.v[0]).toBeGreaterThan(0);
  }
});

test("a point comes back to where it was put on the pitch", () => {
  const frame = frameOf(ELEVEN.corners);
  const [s, t] = onPitch(frame, at(ELEVEN, 30, 12));
  expect(s).toBeCloseTo(30, 1);
  expect(t).toBeCloseTo(12, 1);
});

test("each fix weighs the time to the next, at most ten seconds", () => {
  const points = repeat(at(ELEVEN, 10, 10), 3);
  const track = fixes(points, 5);
  track[2] = { ...track[2], timeMs: track[1].timeMs + 60_000 };
  expect(weightedFixes(track, []).map((fix) => fix.ms)).toEqual([5000, MAX_STEP_MS]);
  // After a pause, the fix before it weighs nothing.
  track[2] = { ...track[2], gap: true };
  expect(weightedFixes(track, []).map((fix) => fix.ms)).toEqual([5000]);
});

test("only the time of the halves counts", () => {
  const track = fixes(repeat(at(ELEVEN, 10, 10), 13), 5);
  const halves: LiveHalf[] = [{ fromMs: T0 + 20_000, toMs: T0 + 40_000 }];
  const weighted = weightedFixes(track, halves);
  expect(weighted.reduce((sum, fix) => sum + fix.ms, 0)).toBe(25_000);
});

test("the zones: more time, more weight; left is where the frame starts", () => {
  const frame = frameOf(ELEVEN.corners);
  // A minute near the start corner, half a minute in the middle.
  const points = [
    ...repeat(at(ELEVEN, 2, 2), 12),
    ...repeat(at(ELEVEN, 55, 44), 6),
    at(ELEVEN, 55, 44),
  ];
  const heat = heatOf(frame, fixes(points), []);
  expect(heat.totalMs).toBe(90_000);
  expect(heat.insideMs).toBe(90_000);
  // The start corner is the bottom left as drawn: the last row, column 0.
  expect(heat.cells[(HEAT_ROWS - 1) * HEAT_COLUMNS]).toBe(60_000);
  // 55 m across of 100 and 44 up of 64: column 6, the third row from the top.
  expect(heat.cells[2 * HEAT_COLUMNS + 6]).toBe(30_000);
  expect(heat.cells.filter((ms) => ms > 0)).toHaveLength(2);
});

test("outside the lines and their margin is off the pitch", () => {
  const frame = frameOf(ELEVEN.corners);
  const points = [
    ...repeat(at(ELEVEN, -3, 10), 2),
    ...repeat(at(ELEVEN, -30, 10), 2),
    at(ELEVEN, 10, 10),
  ];
  const heat = heatOf(frame, fixes(points), []);
  expect(heat.totalMs).toBe(20_000);
  expect(heat.insideMs).toBe(10_000);
  // The touchline's GPS a little out counts in the first column.
  expect(heat.cells.reduce((sum, ms) => sum + ms, 0)).toBe(10_000);
});

test("the middle of the match: not thrown off by the walk to the pitch", () => {
  const walk = [...repeat(at(ELEVEN, -300, 0), 3)];
  const match = [...repeat(at(ELEVEN, 40, 30), 20), at(ELEVEN, 40, 30)];
  const middle = middleOf(fixes([...walk, ...match]), []);
  expect(middle).not.toBeNull();
  const away = toPlane(at(ELEVEN, 40, 30), middle as LatLon);
  expect(Math.hypot(...away)).toBeLessThan(1);
  expect(middleOf([], [])).toBeNull();
});

test("the match's pitch holds most of its time, at least half", () => {
  const onEleven = [...repeat(at(ELEVEN, 50, 30), 20), at(ELEVEN, 50, 30)];
  const chosen = pitchOfMatch([COURT, ELEVEN], fixes(onEleven), []);
  expect(chosen).toEqual({ corners: ELEVEN.corners, source: "osm" });
  // A third of the time on the pitch, the rest off it: no pitch.
  const mostlyOff = [
    ...repeat(at(ELEVEN, 50, 30), 7),
    ...repeat(at(ELEVEN, -300, 0), 14),
  ];
  expect(pitchOfMatch([ELEVEN], fixes(mostlyOff), [])).toBeNull();
  expect(pitchOfMatch([], fixes(onEleven), [])).toBeNull();
});
