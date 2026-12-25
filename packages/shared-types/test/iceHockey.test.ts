import assert from "node:assert/strict";
import { test } from "node:test";

import saved from "../fixtures/ice-hockey-match.json" with { type: "json" };
import list from "../fixtures/ice-hockey-match-list.json" with { type: "json" };
import request from "../fixtures/ice-hockey-match-request.json" with { type: "json" };
import {
  ICE_HOCKEY_COUNT_MAX,
  ICE_HOCKEY_LINES,
  ICE_HOCKEY_MATCH_MAX_S,
  ICE_HOCKEY_OVERTIMES_MAX,
  ICE_HOCKEY_PENALTY_MINUTES,
  ICE_HOCKEY_PERIOD_MAX_S,
  ICE_HOCKEY_PERIODS_MAX,
  ICE_HOCKEY_POSITIONS,
  ICE_HOCKEY_SHIRT_MAX,
  type IceHockeyMatch,
  type IceHockeyMatchList,
  type IceHockeyMatchRequest,
} from "../src/iceHockey.ts";
import { ICE_HOCKEY } from "../src/sports/ice_hockey.ts";

// A match of ice hockey (TASK-692 part A, ADR-0505). The same fixtures are
// checked by the API's test_ice_hockey_api.py.

const sent = request as IceHockeyMatchRequest;
const match = saved as IceHockeyMatch;
const season = list as IceHockeyMatchList;

test("it is a sport without a track", () => {
  assert.deepEqual(ICE_HOCKEY, { activity: "ice_hockey", trackless: true });
});

test("the example is a match the limits allow", () => {
  assert.ok(ICE_HOCKEY_POSITIONS.includes(sent.position ?? "goalie"));
  const long = (Date.parse(sent.ended_at) - Date.parse(sent.started_at)) / 1000;
  assert.ok(long > 0 && long <= ICE_HOCKEY_MATCH_MAX_S);
  const periods = sent.periods ?? [];
  const overtimes = periods.filter((one) => one.kind === "overtime");
  assert.ok(overtimes.length <= ICE_HOCKEY_OVERTIMES_MAX);
  assert.ok(periods.length - overtimes.length <= ICE_HOCKEY_PERIODS_MAX);
  for (const one of periods) {
    const length = (one.to_s ?? 0) - (one.from_s ?? 0);
    assert.ok(length > 0 && length <= ICE_HOCKEY_PERIOD_MAX_S);
    assert.ok((one.effective_s ?? 0) <= length);
  }
  for (const one of sent.penalties ?? []) {
    assert.ok(ICE_HOCKEY_PENALTY_MINUTES.includes(one.minutes));
    assert.ok((one.shirt ?? 0) <= ICE_HOCKEY_SHIRT_MAX);
  }
  for (const one of sent.lines ?? []) {
    assert.ok(one.number >= 1 && one.number <= ICE_HOCKEY_LINES[one.kind]);
  }
  assert.ok((sent.skater?.shots ?? 0) <= ICE_HOCKEY_COUNT_MAX);
});

test("the periods and the won shootout make the final score", () => {
  const scores = (sent.periods ?? []).map((one) => one.score);
  const us = scores.reduce((sum, one) => sum + (one?.us ?? 0), 0);
  const them = scores.reduce((sum, one) => sum + (one?.them ?? 0), 0);
  assert.deepEqual({ us: us + 1, them }, sent.score);
});

test("the clock, the penalties and the shifts may all be left out", () => {
  // Typed: a match with its times and its score alone is a request.
  const plain: IceHockeyMatchRequest = {
    started_at: sent.started_at,
    ended_at: sent.ended_at,
    score: { us: 2, them: 2 },
  };
  assert.deepEqual(Object.keys(plain), ["started_at", "ended_at", "score"]);
});

test("nothing says the metres, nor who a shirt or a line is", () => {
  const keys = new Set<string>();
  JSON.stringify([sent, match, season], (key, value: unknown) => {
    keys.add(key);
    return value;
  });
  for (const key of ["distance_m", "track", "name", "nickname", "player", "players"]) {
    assert.ok(!keys.has(key), key);
  }
});

test("the match saved is the one sent, and the list sums it", () => {
  assert.deepEqual(match.periods, sent.periods);
  assert.deepEqual(match.penalties, sent.penalties);
  assert.deepEqual(match.lines, sent.lines);
  assert.equal(season.matches[0]?.id, match.id);
  assert.equal(season.totals.played, season.matches.length);
  assert.deepEqual(season.totals.skater, match.skater);
});
