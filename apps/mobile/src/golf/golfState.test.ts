import saved from "@shaperoute/shared-types/fixtures/golf-round.json";
import example from "@shaperoute/shared-types/fixtures/golf-round-request.json";
import type { GolfRoundRequest } from "@shaperoute/shared-types/src/golf";

import {
  cleanCourseName,
  currentHole,
  endGolf,
  golfAdjust,
  golfBelongsToRun,
  golfFairway,
  golfPutt,
  golfRequest,
  golfScore,
  golfStroke,
  golfUndo,
  goToHole,
  knownPars,
  newGolfRound,
  setGolfPar,
  type GolfUnderWay,
} from "./golfState";

// A round of golf under way (TASK-552 part C3): taps, «Undo», + and −, the
// par, and the body and score the API keeps (golf_rounds.py).

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const request = example as GolfRoundRequest;

function times<T>(n: number, step: (value: T) => T, value: T): T {
  return Array.from({ length: n }).reduce<T>((one) => step(one), value);
}

/** The example round played tap by tap. */
function played(): GolfUnderWay {
  const pars = Object.fromEntries(request.holes.map((hole) => [hole.number, hole.par]));
  let round = newGolfRound(
    T0,
    9,
    { osm: request.course_osm, name: request.course_name },
    pars,
  );
  for (const hole of request.holes) {
    round = goToHole(round, hole.number);
    round = times(hole.strokes - hole.putts, golfStroke, round);
    round = times(hole.putts, golfPutt, round);
    if (hole.fairway_hit !== null) {
      round = golfFairway(round, hole.fairway_hit);
    }
  }
  return round;
}

test("the example round, tap by tap, is the contract's request and score", () => {
  const round = played();
  expect(golfRequest(round)).toEqual(request);
  // The score is the API's (golf-round.json).
  expect(golfScore(9, golfRequest(round).holes)).toEqual(saved.score);
});

test("a stroke, a putt, «Fairway hit» and «Undo» on the hole being played", () => {
  let round = newGolfRound(T0, 18, {}, { 1: 4 });
  round = golfStroke(round);
  round = golfFairway(round);
  round = golfPutt(round);
  expect(currentHole(round)).toEqual({
    number: 1,
    par: 4,
    strokes: 2,
    putts: 1,
    fairwayHit: true,
  });
  round = golfUndo(round);
  expect(currentHole(round)).toMatchObject({ strokes: 1, putts: 0, fairwayHit: true });
  round = golfUndo(round);
  expect(currentHole(round)).toMatchObject({ strokes: 1, fairwayHit: null });
  // A second «Fairway hit» takes it back, and «Undo» brings it again.
  round = golfFairway(golfFairway(round));
  expect(currentHole(round).fairwayHit).toBeNull();
  expect(currentHole(golfUndo(round)).fairwayHit).toBe(true);
  // Missed, then «Undo»: back to what it was.
  const missed = golfFairway(golfFairway(round), false);
  expect(currentHole(missed).fairwayHit).toBe(false);
  expect(currentHole(golfUndo(missed)).fairwayHit).toBe(true);
  expect(golfFairway(missed, false)).toBe(missed);
  // «Undo» on the next hole takes back the tap of the one before.
  round = goToHole(golfStroke(round), 2);
  expect(golfUndo(round).holes[0].strokes).toBe(1);
  expect(golfUndo(newGolfRound(T0, 9))).toEqual(newGolfRound(T0, 9));
});

test("a par 3 has no fairway; the strokes stop at the API's most", () => {
  let round = newGolfRound(T0, 9, {}, { 1: 3 });
  expect(golfFairway(round)).toBe(round);
  round = times(25, golfStroke, round);
  expect(currentHole(round).strokes).toBe(20);
  expect(currentHole(golfPutt(round)).putts).toBe(0);
  // A par 3 set by hand clears a fairway marked before.
  let four = golfFairway(newGolfRound(T0, 9, {}, { 1: 4 }));
  four = setGolfPar(four, 1, 3);
  expect(currentHole(four)).toMatchObject({ par: 3, fairwayHit: null });
  expect(setGolfPar(four, 1, 7)).toBe(four);
});

test("+ and − on the scorecard keep the putts within the strokes", () => {
  let round = times(3, golfPutt, newGolfRound(T0, 9, {}, { 1: 4 }));
  round = golfAdjust(round, 1, "strokes", -1);
  expect(round.holes[0]).toMatchObject({ strokes: 2, putts: 2 });
  round = golfAdjust(round, 1, "putts", 1);
  expect(round.holes[0].putts).toBe(2);
  round = golfAdjust(golfAdjust(round, 1, "strokes", -1), 1, "strokes", -1);
  expect(round.holes[0]).toMatchObject({ strokes: 0, putts: 0 });
  expect(golfAdjust(round, 1, "strokes", -1).holes[0].strokes).toBe(0);
  // Not an «Undo» tap.
  expect(golfAdjust(round, 2, "strokes", 1).taps).toEqual(round.taps);
});

test("only the holes with a par and a stroke go to the API", () => {
  let round = newGolfRound(T0, 9, {}, { 1: 4 });
  round = golfStroke(goToHole(golfStroke(round), 2));
  expect(golfRequest(round).holes.map((hole) => hole.number)).toEqual([1]);
  round = setGolfPar(round, 2, 5);
  expect(golfRequest(round).holes.map((hole) => hole.number)).toEqual([1, 2]);
  expect(knownPars(round)).toEqual({ 1: 4, 2: 5 });
  expect(golfScore(9, golfRequest(round).holes)).toMatchObject({
    holes_played: 2,
    finished: false,
    to_par: -7,
    birdies_or_better: 2,
  });
});

test("a course from the map is kept as the API takes it", () => {
  const round = newGolfRound(
    T0,
    18,
    { osm: "node/1", name: " Lakeside\nGolf\u0007 " },
    {
      1: 2,
      2: 7,
      3: 5,
    },
  );
  expect(round.course).toEqual({ osm: null, name: "Lakeside Golf" });
  expect(round.holes.map((hole) => hole.par).slice(0, 3)).toEqual([null, null, 5]);
  expect(cleanCourseName("x".repeat(100))).toHaveLength(80);
  expect(cleanCourseName("  ")).toBeNull();
  expect(cleanCourseName(null)).toBeNull();
  expect(goToHole(round, 40).current).toBe(18);
  expect(goToHole(round, 0).current).toBe(1);
});

test("a round belongs to the recording it was played in", () => {
  const round = newGolfRound(T0, 9);
  expect(golfBelongsToRun(round, T0 + MIN, T0 + 200 * MIN, T0 + 201 * MIN)).toBe(true);
  expect(golfBelongsToRun(round, T0 + 30 * MIN, T0 + 200 * MIN, T0)).toBe(false);
  expect(golfBelongsToRun(round, null, null, T0 + MIN)).toBe(true);
  expect(golfBelongsToRun(endGolf(round, T0 + MIN), null, null, T0 + MIN)).toBe(false);
  expect(endGolf(endGolf(round, T0 + 1), T0 + 2).endedMs).toBe(T0 + 1);
});
