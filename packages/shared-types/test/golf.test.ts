import assert from "node:assert/strict";
import { test } from "node:test";

import courses from "../fixtures/golf-courses.json" with { type: "json" };
import list from "../fixtures/golf-round-list.json" with { type: "json" };
import saved from "../fixtures/golf-round.json" with { type: "json" };
import request from "../fixtures/golf-round-request.json" with { type: "json" };
import {
  GOLF_COURSE_NAME_MAX,
  GOLF_COURSES_MAX,
  GOLF_COURSES_NEAR_M,
  GOLF_HOLE_COUNTS,
  GOLF_HOLES_MAX,
  GOLF_OSM_ID_PATTERN,
  GOLF_PAR_MAX,
  GOLF_PAR_MIN,
  GOLF_STROKES_MAX,
  type GolfCourses,
  type GolfRound,
  type GolfRoundList,
  type GolfRoundRequest,
  inRegulation,
} from "../src/golf.ts";
import { MATCH_SPORTS } from "../src/index.ts";

// A round of golf (TASK-552 part C1, ADR-0436). The same fixtures are
// checked by the API's test_golf_rounds.py.

const round = request as GolfRoundRequest;
const season = list as GolfRoundList;

test("golf is no match an app of before asks for", () => {
  assert.deepEqual([...MATCH_SPORTS], ["football", "futsal"]);
  assert.deepEqual([...GOLF_HOLE_COUNTS], [9, 18]);
  assert.equal(GOLF_HOLES_MAX, 18);
});

test("the example is a round the limits allow", () => {
  assert.ok((GOLF_HOLE_COUNTS as readonly number[]).includes(round.holes_count));
  assert.ok(round.holes.length <= round.holes_count);
  const numbers = round.holes.map((hole) => hole.number);
  assert.equal(new Set(numbers).size, numbers.length);
  for (const hole of round.holes) {
    assert.ok(hole.number >= 1 && hole.number <= GOLF_HOLES_MAX);
    assert.ok(hole.par >= GOLF_PAR_MIN && hole.par <= GOLF_PAR_MAX);
    assert.ok(hole.strokes >= 1 && hole.strokes <= GOLF_STROKES_MAX);
    assert.ok(hole.putts >= 0 && hole.putts <= hole.strokes);
    if (hole.par === GOLF_PAR_MIN) {
      assert.equal(hole.fairway_hit, null);
    }
  }
  assert.ok((round.course_name ?? "").length <= GOLF_COURSE_NAME_MAX);
  assert.match(round.course_osm ?? "", GOLF_OSM_ID_PATTERN);
  assert.doesNotMatch("node/1", GOLF_OSM_ID_PATTERN);
});

test("green in regulation is two putts for par", () => {
  assert.ok(inRegulation({ par: 4, strokes: 4, putts: 2 }));
  assert.ok(inRegulation({ par: 3, strokes: 2, putts: 1 }));
  assert.ok(!inRegulation({ par: 4, strokes: 4, putts: 1 }));
  assert.ok(inRegulation({ par: 5, strokes: 5, putts: 2 }));
});

test("the example season is the example round and adds up", () => {
  const times = season.rounds.map((row) => Date.parse(row.started_at));
  assert.deepEqual(
    times,
    [...times].sort((a, b) => b - a),
  );
  const bare = season.rounds.find((row) => row.score === null);
  assert.ok(bare);
  assert.equal(bare.holes_count, null);
  const played = season.rounds.find((row) => row.score !== null);
  assert.ok(played?.score);
  const holes = round.holes;
  const strokes = holes.reduce((sum, hole) => sum + hole.strokes, 0);
  const par = holes.reduce((sum, hole) => sum + hole.par, 0);
  assert.equal(played.score.strokes, strokes);
  assert.equal(played.score.par, par);
  assert.equal(played.score.to_par, strokes - par);
  assert.equal(played.score.finished, holes.length === round.holes_count);
  assert.equal(played.score.greens_in_regulation, holes.filter(inRegulation).length);
  const over = holes.map((hole) => hole.strokes - hole.par);
  assert.equal(played.score.birdies_or_better, over.filter((one) => one <= -1).length);
  assert.equal(played.score.pars, over.filter((one) => one === 0).length);
  assert.equal(played.score.bogeys, over.filter((one) => one === 1).length);
  assert.equal(
    played.score.double_bogeys_or_worse,
    over.filter((one) => one >= 2).length,
  );
  assert.equal(season.totals.rounds, season.rounds.length);
  assert.equal(
    season.totals.distance_m,
    season.rounds.reduce((sum, row) => sum + row.distance_m, 0),
  );
  assert.equal(season.bests.holes_count, 9);
  assert.deepEqual(season.bests.best, {
    id: played.id,
    strokes: played.score.strokes,
    to_par: played.score.to_par,
  });
  assert.equal(season.bests.average_to_par, played.score.to_par);
});

test("the example answer is the example round, with what the API adds", () => {
  const answer = saved as GolfRound;
  assert.equal(answer.holes_count, round.holes_count);
  assert.equal(answer.course_name, round.course_name);
  assert.deepEqual(
    answer.holes.map(({ green_in_regulation, ...hole }) => hole),
    round.holes,
  );
  assert.deepEqual(
    answer.holes.map((hole) => hole.green_in_regulation),
    round.holes.map(inRegulation),
  );
  const played = season.rounds.find((row) => row.id === answer.id);
  assert.deepEqual(answer.score, played?.score);
});

test("the example courses keep the limits, the nearest first", () => {
  const answer = courses as GolfCourses;
  assert.ok(answer.courses.length <= GOLF_COURSES_MAX);
  const away = answer.courses.map((course) => course.distance_m);
  assert.deepEqual(
    away,
    [...away].sort((a, b) => a - b),
  );
  for (const course of answer.courses) {
    assert.match(course.id, GOLF_OSM_ID_PATTERN);
    assert.ok(course.distance_m <= GOLF_COURSES_NEAR_M);
    const numbers = course.holes.map((hole) => hole.number);
    assert.deepEqual(
      numbers,
      [...numbers].sort((a, b) => a - b),
    );
    for (const hole of course.holes) {
      assert.ok(hole.number >= 1 && hole.number <= GOLF_HOLES_MAX);
      assert.ok(hole.par >= GOLF_PAR_MIN && hole.par <= GOLF_PAR_MAX);
      if (hole.green !== null) {
        for (const point of [hole.green.front, hole.green.middle, hole.green.back]) {
          assert.equal(point.length, 2);
        }
      }
    }
  }
  // The example has a hole with its green and one without.
  const holes = answer.courses.flatMap((course) => course.holes);
  assert.ok(holes.some((hole) => hole.green !== null));
  assert.ok(holes.some((hole) => hole.green === null));
});
