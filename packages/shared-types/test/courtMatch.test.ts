import assert from "node:assert/strict";
import { test } from "node:test";

import list from "../fixtures/court-match-list.json" with { type: "json" };
import basketball from "../fixtures/court-match-request-basketball.json" with { type: "json" };
import tennis from "../fixtures/court-match-request-tennis.json" with { type: "json" };
import {
  COURT_FORMATS,
  COURT_FOULS_MAX,
  COURT_GAMES_MAX,
  COURT_POINTS,
  COURT_RULES,
  COURT_SCORE_MAX,
  COURT_SPORTS,
  type CourtMatchList,
  type CourtMatchRequest,
  type CourtSport,
  INDOOR_MATCH_SPORTS,
  MATCH_EVENTS_MAX,
  MATCH_SPORTS,
} from "../src/index.ts";

// A match of basketball, tennis or padel (TASK-552 parts D1 and H1,
// ADR-0436). The same fixtures are checked by the API's
// test_court_matches.py.

const requests: [CourtSport, CourtMatchRequest][] = [
  ["basketball", basketball as CourtMatchRequest],
  ["tennis", tennis as CourtMatchRequest],
];

test("the court sports are apart from the two footballs", () => {
  assert.deepEqual([...COURT_SPORTS], ["basketball", "tennis", "padel"]);
  assert.deepEqual(Object.keys(COURT_RULES), [...COURT_SPORTS]);
  // An app of before asks for a match by MATCH_SPORTS and for a match
  // indoors by INDOOR_MATCH_SPORTS: neither grew, so it never asks for one
  // of these.
  assert.deepEqual([...MATCH_SPORTS], ["football", "futsal"]);
  assert.deepEqual([...INDOOR_MATCH_SPORTS], ["football", "futsal"]);
  for (const sport of COURT_SPORTS) {
    assert.ok(!(MATCH_SPORTS as readonly string[]).includes(sport));
  }
});

test("only tennis has a format, only tennis and padel have sets", () => {
  assert.deepEqual([...COURT_RULES.tennis.formats], [...COURT_FORMATS]);
  assert.deepEqual([...COURT_RULES.padel.formats], []);
  assert.deepEqual([...COURT_RULES.basketball.formats], []);
  assert.equal(COURT_RULES.basketball.maxSets, 0);
  assert.equal(COURT_RULES.tennis.maxSets, 5);
  assert.equal(COURT_RULES.padel.maxSets, 3);
  assert.deepEqual([...COURT_RULES.padel.positions], ["left_side", "right_side"]);
  assert.deepEqual([...COURT_RULES.tennis.positions], []);
  assert.deepEqual([...COURT_RULES.tennis.kinds], [...COURT_RULES.padel.kinds]);
});

for (const [sport, request] of requests) {
  test(`the example of ${sport} is a request its rules allow`, () => {
    const rules = COURT_RULES[sport];
    if (request.format != null) {
      assert.ok((rules.formats as readonly string[]).includes(request.format));
    }
    if (request.position != null) {
      assert.ok((rules.positions as readonly string[]).includes(request.position));
    }
    for (const score of [request.score_us, request.score_them]) {
      assert.ok(Number.isInteger(score) && score >= 0 && score <= COURT_SCORE_MAX);
    }
    const periods = request.periods ?? [];
    assert.ok(periods.length >= 1 && periods.length <= rules.maxPeriods);
    periods.forEach((period, index) => {
      const length = period.to_s - period.from_s;
      assert.ok(length > 0 && length <= rules.maxPeriodS);
      if (index > 0) {
        assert.ok(period.from_s >= periods[index - 1].to_s);
      }
    });
    const events = request.events ?? [];
    assert.ok(events.length >= 1 && events.length <= MATCH_EVENTS_MAX);
    for (const event of events) {
      assert.ok((rules.kinds as readonly string[]).includes(event.kind));
      assert.equal(event.period === null, event.second === null);
      if (event.period !== null && event.second !== null) {
        const period = periods[event.period - 1];
        assert.ok(period && event.second <= period.to_s - period.from_s);
      }
    }
    // The example has a tap added at the end, without its period.
    assert.ok(events.some((event) => event.period === null));
    assert.ok((request.sets ?? []).length <= rules.maxSets);
  });
}

test("the player's points of the example are no more than the team's", () => {
  const request = basketball as CourtMatchRequest;
  const events = request.events ?? [];
  const points = events.reduce(
    (sum, event) => sum + (COURT_POINTS[event.kind as keyof typeof COURT_POINTS] ?? 0),
    0,
  );
  assert.equal(points, 8);
  assert.ok(points <= request.score_us);
  const fouls = events.filter((event) => event.kind === "foul").length;
  assert.ok(fouls <= COURT_FOULS_MAX);
  assert.equal(request.sets, undefined);
});

test("the score of the tennis example is its sets won and lost", () => {
  const request = tennis as CourtMatchRequest;
  const sets = request.sets ?? [];
  assert.ok(sets.length >= 1);
  for (const set of sets) {
    assert.ok(set.us >= 0 && set.us <= COURT_GAMES_MAX);
    assert.ok(set.them >= 0 && set.them <= COURT_GAMES_MAX);
  }
  assert.equal(request.score_us, sets.filter((set) => set.us > set.them).length);
  assert.equal(request.score_them, sets.filter((set) => set.us < set.them).length);
  assert.equal(request.position, undefined);
});

test("the example season counts every tap of its sport and sums them", () => {
  const season = list as CourtMatchList;
  assert.ok(COURT_SPORTS.includes(season.activity));
  const kinds = [...COURT_RULES[season.activity].kinds];
  const times = season.matches.map((match) => Date.parse(match.started_at));
  assert.deepEqual(
    times,
    [...times].sort((a, b) => b - a),
  );
  for (const match of season.matches) {
    assert.deepEqual(Object.keys(match.taps), kinds);
  }
  const bare = season.matches.find((match) => match.score_us === null);
  assert.ok(bare);
  assert.equal(bare.team, null);
  assert.equal(bare.points, 0);
  assert.equal(season.totals.played, season.matches.length);
  assert.equal(
    season.totals.points,
    season.matches.reduce((sum, match) => sum + (match.points ?? 0), 0),
  );
  assert.equal(
    season.totals.distance_m,
    season.matches.reduce((sum, match) => sum + match.distance_m, 0),
  );
  assert.equal(season.records.points?.value, 8);
});
