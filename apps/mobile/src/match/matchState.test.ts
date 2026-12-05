import match from "@shaperoute/shared-types/fixtures/match.json";
import pitch from "@shaperoute/shared-types/fixtures/match-pitch.json";
import type { LatLon, MatchPitch } from "@shaperoute/shared-types";
import { MATCH_HEAT_ZONE_MAX_S } from "@shaperoute/shared-types";

import { fromPlane } from "../mapdraw/plane";
import type { TrackFix } from "../navigation/trackRecorder";
import {
  belongsToRun,
  canAdd,
  changeCount,
  changeScore,
  cleanName,
  countOf,
  endMatch,
  heatSeconds,
  matchRequest,
  minuteOf,
  newMatch,
  phaseOf,
  positionsOf,
  resultOf,
  resumeMatch,
  tap,
  undoLast,
  whistle,
  withHeat,
  withPitch,
  withSetup,
} from "./matchState";
import { frameOf } from "./pitchMap";

// A football or five-a-side match as it goes (TASK-552 part B3, ADR-0436):
// the halves, the taps with their minute, the summary's + / −, and the body
// PUT /me/matches/{key} takes, inside the API's limits (matches.py).

const T0 = 1_800_000_000_000;
const MIN = 60_000;

/** A match of 7-a-side: whistle at 2', half-time at 33', back at 38', end
 * at 69'. */
function played() {
  let m = withSetup(newMatch("football", T0), {
    format: "seven",
    team: " Bar Sport ",
    opponent: "Real Stazione",
    position: "midfielder",
  });
  m = whistle(m, T0 + 2 * MIN);
  m = tap(m, "goal", T0 + 25 * MIN);
  m = whistle(m, T0 + 33 * MIN);
  m = whistle(m, T0 + 38 * MIN);
  m = tap(m, "assist", T0 + 43 * MIN);
  m = tap(m, "yellow", T0 + 63 * MIN);
  return whistle(m, T0 + 69 * MIN);
}

test("the setup keeps what the sport allows, names without spaces around", () => {
  const m = played();
  expect(m.set).toBe(true);
  expect(m.setup).toEqual({
    format: "seven",
    team: "Bar Sport",
    opponent: "Real Stazione",
    position: "midfielder",
  });
  // Five-a-side has no format, and a football position is not one of it.
  const futsal = withSetup(newMatch("futsal", T0), {
    format: "eleven",
    team: "   ",
    opponent: null,
    position: "midfielder",
  });
  expect(futsal.setup).toEqual({
    format: null,
    team: null,
    opponent: null,
    position: null,
  });
  expect(positionsOf("futsal")).toEqual(["goalkeeper", "winger", "pivot", "universal"]);
  expect(cleanName("x".repeat(70))).toHaveLength(60);
});

test("the whistle goes through the phases, nothing after the end", () => {
  let m = newMatch("futsal", T0);
  const phases = [phaseOf(m)];
  for (let i = 1; i <= 4; i += 1) {
    m = whistle(m, T0 + i * 20 * MIN);
    phases.push(phaseOf(m));
  }
  expect(phases).toEqual(["before", "first", "break", "second", "over"]);
  expect(whistle(m, T0 + 200 * MIN)).toBe(m);
});

test("a tap has its minute, the second half after the first's minutes", () => {
  const m = played();
  const [goal, assist, yellow] = m.events;
  // 23 minutes after the whistle: the 24th minute.
  expect(minuteOf(m, goal)).toBe(24);
  // The first half lasted 31 minutes; 5 minutes into the second.
  expect(minuteOf(m, assist)).toBe(31 + 6);
  expect(minuteOf(m, yellow)).toBe(31 + 26);
  expect(minuteOf(m, { kind: "goal", atMs: null })).toBeNull();
});

test("a tap in the break or before the whistle has no time", () => {
  let m = tap(newMatch("football", T0), "goal", T0 + MIN);
  m = whistle(whistle(m, T0 + 2 * MIN), T0 + 3 * MIN);
  m = tap(m, "assist", T0 + 4 * MIN);
  expect(m.events.map((event) => event.atMs)).toEqual([null, null]);
});

test("undo takes the last tap away", () => {
  const m = played();
  expect(undoLast(m).events.map((event) => event.kind)).toEqual(["goal", "assist"]);
  expect(undoLast(newMatch("football", T0)).events).toEqual([]);
});

test("cards stop at what a match gives; the score follows goals and assists", () => {
  let m = newMatch("football", T0);
  for (let i = 0; i < 3; i += 1) {
    m = tap(m, "yellow", T0);
    m = changeCount(m, "red", 1);
  }
  expect(countOf(m, "yellow")).toBe(2);
  expect(countOf(m, "red")).toBe(1);
  expect(canAdd(m, "yellow")).toBe(false);
  m = changeCount(changeCount(m, "goal", 1), "assist", 1);
  expect(m.scoreUs).toBe(2);
  // «Us» never under the player's goals and assists; «Them» never under 0.
  expect(changeScore(m, "us", -1)).toBe(m);
  expect(changeScore(m, "them", -1)).toBe(m);
  expect(changeScore(m, "us", 1).scoreUs).toBe(3);
});

test("− takes a tap without a time first, else the last of its kind", () => {
  let m = played();
  m = changeCount(m, "goal", 1);
  expect(m.events.filter((event) => event.kind === "goal").map((e) => e.atMs)).toEqual([
    T0 + 25 * MIN,
    null,
  ]);
  m = changeCount(m, "goal", -1);
  expect(m.events.filter((event) => event.kind === "goal")).toHaveLength(1);
  m = changeCount(m, "goal", -1);
  expect(countOf(m, "goal")).toBe(0);
  expect(changeCount(m, "red", -1)).toBe(m);
});

test("the result", () => {
  const m = played();
  // 2–0: the goal and the assist.
  expect(resultOf(m)).toBe("won");
  const tied = changeScore(changeScore(m, "them", 1), "them", 1);
  expect(resultOf(tied)).toBe("tied");
  expect(resultOf(changeScore(tied, "them", 1))).toBe("lost");
  expect(resultOf(newMatch("futsal", T0))).toBe("tied");
});

test("the request is the contract's example for the same match", () => {
  let m = played();
  m = changeCount(m, "goal", 1);
  // 3 from the goals and the assist, one scored by a teammate alone.
  m = changeScore(m, "us", 1);
  m = changeScore(changeScore(m, "them", 1), "them", 1);
  // The run began a minute before the sheet, its last fix at 70'.
  expect(matchRequest(m, T0, T0 + 70 * MIN)).toEqual(match);
});

test("its pitch goes with the request, and only when it has one (part B5b)", () => {
  const m = played();
  expect(matchRequest(m, T0, T0 + 70 * MIN)).not.toHaveProperty("pitch");
  expect(matchRequest(withPitch(m, null), T0, T0 + 70 * MIN)).not.toHaveProperty(
    "pitch",
  );
  const found = withPitch(m, pitch as MatchPitch);
  expect(matchRequest(found, T0, T0 + 70 * MIN).pitch).toEqual(pitch);
});

// The heat map kept with the match for its activity page (part B5e).

const PITCH = pitch as MatchPitch;

/** `count` fixes five seconds apart, `s` metres along the pitch and `t`
 * across it. */
function standing(s: number, t: number, count: number, fromMs = T0): TrackFix[] {
  const frame = frameOf(PITCH.corners);
  const at: LatLon = fromPlane(frame.origin, [
    frame.start[0] + s * frame.u[0] + t * frame.v[0],
    frame.start[1] + s * frame.u[1] + t * frame.v[1],
  ]);
  return Array.from({ length: count }, (_, i) => ({
    point: at,
    timeMs: fromMs + i * 5000,
    accuracyM: 5,
  }));
}

test("the heat map in whole seconds: the time on each zone, the last fix none", () => {
  const heat = heatSeconds(PITCH, standing(12, 9, 61), []);
  expect(heat).toHaveLength(96);
  expect(heat.every((seconds) => Number.isInteger(seconds))).toBe(true);
  expect(heat.reduce((a, b) => a + b, 0)).toBe(300);
  expect(heat.filter((seconds) => seconds > 0)).toEqual([300]);
  // Hours on one zone: at most what the API takes.
  const day = standing(12, 9, 4 * 720 + 1);
  expect(Math.max(...heatSeconds(PITCH, day, []))).toBe(MATCH_HEAT_ZONE_MAX_S);
});

test("the heat map follows the pitch and the halves; the same match when nothing changed", () => {
  // Ten minutes before the whistle, on the pitch.
  const fixes = standing(12, 9, 61, T0 - 10 * MIN);
  const none = played();
  expect(withHeat(none, fixes)).toBe(none);
  const found = withHeat(withPitch(none, PITCH), fixes);
  // Only the minutes inside the halves count: none of these fixes is.
  expect(found.heat?.reduce((a, b) => a + b, 0)).toBe(0);
  expect(withHeat(found, fixes)).toBe(found);
  const inHalf = standing(12, 9, 61, T0 + 5 * MIN);
  expect(withHeat(found, inHalf).heat?.reduce((a, b) => a + b, 0)).toBe(300);
  // The pitch gone, the heat map with it.
  expect(withHeat({ ...found, pitch: null }, fixes).heat).toBeNull();
});

test("the heat map goes with its pitch in the request, never alone", () => {
  const m = played();
  const heat = Array.from({ length: 96 }, (_, i) => i);
  expect(matchRequest({ ...m, heat }, T0, T0 + 70 * MIN)).not.toHaveProperty("heat");
  const found = { ...withPitch(m, PITCH), heat };
  expect(matchRequest(found, T0, T0 + 70 * MIN).heat).toEqual(heat);
  expect(matchRequest(withPitch(m, PITCH), T0, T0 + 70 * MIN)).not.toHaveProperty(
    "heat",
  );
});

test("halves are cut to the run and to an hour; a tap outside goes untimed", () => {
  let m = newMatch("football", T0);
  m = whistle(m, T0 - 5 * MIN);
  m = tap(m, "goal", T0 - 2 * MIN);
  m = endMatch(m, T0 + 90 * MIN);
  const request = matchRequest(m, T0, T0 + 80 * MIN);
  expect(request.halves).toEqual([{ from_s: 0, to_s: 3600 }]);
  expect(request.events).toEqual([{ kind: "goal", half: null, second: null }]);
  expect(request.score_us).toBe(1);
});

test("a half still on at the end ends with the run", () => {
  const m = whistle(newMatch("futsal", T0), T0 + MIN);
  expect(matchRequest(m, T0, T0 + 41 * MIN).halves).toEqual([
    { from_s: 60, to_s: 2460 },
  ]);
});

test("a match is its recording's, not one discarded before or of another day", () => {
  const m = newMatch("football", T0);
  // Before the first fix: only just opened, and not ended.
  expect(belongsToRun(m, null, null, T0 + 4 * MIN)).toBe(true);
  expect(belongsToRun(m, null, null, T0 + 6 * MIN)).toBe(false);
  expect(belongsToRun(endMatch(m, T0 + MIN), null, null, T0 + 2 * MIN)).toBe(false);
  // With fixes: opened a little before the first, not after the last.
  expect(belongsToRun(m, T0 + 3 * MIN, T0 + 60 * MIN, T0 + 61 * MIN)).toBe(true);
  expect(belongsToRun(m, T0 + 10 * MIN, T0 + 60 * MIN, T0 + 61 * MIN)).toBe(false);
  expect(belongsToRun(m, T0 - 60 * MIN, T0 - MIN, T0)).toBe(false);
});

// Part B7: what the scan of 2026-12-05 found.

test("undo and − take back the point a goal or an assist raised", () => {
  let m = whistle(newMatch("football", T0), T0 + MIN);
  // A goal by mistake: «1–0 · Won» no more once it is taken away.
  m = tap(m, "goal", T0 + 5 * MIN);
  expect(m.scoreUs).toBe(1);
  m = undoLast(m);
  expect([m.scoreUs, countOf(m, "goal"), resultOf(m)]).toEqual([0, 0, "tied"]);
  // The same with − at the end, for a goal and an assist.
  m = changeCount(tap(m, "assist", T0 + 6 * MIN), "goal", 1);
  expect(m.scoreUs).toBe(2);
  m = changeCount(m, "goal", -1);
  expect(m.scoreUs).toBe(1);
  m = changeCount(m, "assist", -1);
  expect(m.scoreUs).toBe(0);
  // A card taken away leaves the score as it is.
  m = undoLast(tap(tap(m, "goal", T0 + 7 * MIN), "yellow", T0 + 8 * MIN));
  expect([m.scoreUs, countOf(m, "goal")]).toEqual([1, 1]);
});

test("a score written by hand stays when a tap is taken away", () => {
  let m = tap(whistle(newMatch("football", T0), T0 + MIN), "goal", T0 + 5 * MIN);
  m = changeScore(changeScore(m, "us", 1), "us", 1);
  expect(m.scoreUs).toBe(3);
  m = undoLast(m);
  expect([m.scoreUs, countOf(m, "goal")]).toEqual([3, 0]);
  // Written before the goal: the goal raised nothing, so nothing goes.
  let n = changeScore(newMatch("futsal", T0), "us", 1);
  n = undoLast(tap(n, "goal", T0));
  expect(n.scoreUs).toBe(1);
});

test("a match kept before part B7 keeps its score as it did", () => {
  const { raisedUs: _raised, ...before } = tap(newMatch("football", T0), "goal", T0);
  expect(before.scoreUs).toBe(1);
  expect(undoLast(before).scoreUs).toBe(1);
});

test("«Keep running» after the end opens again the half the end closed", () => {
  // Stopped in the first half at 20', back at 24': the first half goes
  // on, the four minutes counted, as on the referee's watch.
  let m = whistle(newMatch("football", T0), T0 + 2 * MIN);
  m = endMatch(m, T0 + 20 * MIN);
  expect(phaseOf(m)).toBe("break");
  m = resumeMatch(m);
  expect([phaseOf(m), m.endedMs]).toEqual(["first", null]);
  m = tap(m, "goal", T0 + 26 * MIN);
  expect(minuteOf(m, m.events[0])).toBe(25);
  // The whistle then ends the first half, as always.
  m = whistle(m, T0 + 33 * MIN);
  expect(m.halves).toEqual([{ fromMs: T0 + 2 * MIN, toMs: T0 + 33 * MIN }]);
  // In the second half, the same: not «over».
  m = endMatch(whistle(m, T0 + 38 * MIN), T0 + 50 * MIN);
  expect(phaseOf(m)).toBe("over");
  expect(phaseOf(resumeMatch(m))).toBe("second");
});

test("ended in the break, «Keep running» goes back to the break", () => {
  let m = whistle(whistle(newMatch("futsal", T0), T0 + MIN), T0 + 21 * MIN);
  m = resumeMatch(endMatch(m, T0 + 23 * MIN));
  expect(phaseOf(m)).toBe("break");
  expect(m.halves).toEqual([{ fromMs: T0 + MIN, toMs: T0 + 21 * MIN }]);
  // A match kept before, which does not say: it goes on as it did.
  const { closedAtEnd: _closed, ...before } = endMatch(
    whistle(newMatch("futsal", T0), T0 + MIN),
    T0 + 9 * MIN,
  );
  expect(phaseOf(resumeMatch(before))).toBe("break");
});
