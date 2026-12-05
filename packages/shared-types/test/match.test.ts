import assert from "node:assert/strict";
import { test } from "node:test";

import match from "../fixtures/match.json" with { type: "json" };
import matchHeat from "../fixtures/match-heat.json" with { type: "json" };
import matchPitch from "../fixtures/match-pitch.json" with { type: "json" };
import nearPitches from "../fixtures/pitches.json" with { type: "json" };
import {
  MATCH_CARDS_MAX,
  MATCH_EVENT_KINDS,
  MATCH_FORMATS,
  MATCH_HALF_MAX_S,
  MATCH_HEAT_COLUMNS,
  MATCH_HEAT_ROWS,
  MATCH_HEAT_ZONE_MAX_S,
  MATCH_NAME_MAX,
  MATCH_POSITIONS,
  MATCH_SCORE_MAX,
  MATCH_SPORTS,
  type MatchPitch,
  type MatchRequest,
  PITCH_ANGLE_SLACK_DEG,
  PITCH_NEAR_M,
  PITCH_SIDE_MAX_M,
  PITCH_SIDE_MIN_M,
  PITCH_SOURCES,
  PITCH_SPORTS,
  type PitchCorner,
  type Pitches,
} from "../src/index.ts";

// A football or five-a-side match (TASK-552 part B2, ADR-0436). The same
// fixture is checked by the API's test_matches.py.

const request = match as MatchRequest;

test("a match is of the two footballs", () => {
  // Both recorded without a shape (sports/football.ts and futsal.ts, part
  // B1); their positions are each its own.
  assert.deepEqual([...MATCH_SPORTS], ["football", "futsal"]);
  assert.deepEqual(Object.keys(MATCH_POSITIONS), [...MATCH_SPORTS]);
});

test("the positions are those of part 0, choice 6", () => {
  assert.deepEqual(
    [...MATCH_POSITIONS.football],
    ["goalkeeper", "defender", "midfielder", "forward"],
  );
  assert.deepEqual(
    [...MATCH_POSITIONS.futsal],
    ["goalkeeper", "winger", "pivot", "universal"],
  );
});

test("the example match is a request of the contract, of football", () => {
  assert.ok(request.format && MATCH_FORMATS.includes(request.format));
  for (const name of [request.team, request.opponent]) {
    assert.ok(name && name.trim() === name && name.length <= MATCH_NAME_MAX);
  }
  assert.ok(
    (MATCH_POSITIONS.football as readonly string[]).includes(request.position ?? ""),
  );
  assert.ok(
    request.score_us <= MATCH_SCORE_MAX && request.score_them <= MATCH_SCORE_MAX,
  );
});

test("its halves follow one another, each within an hour", () => {
  const halves = request.halves ?? [];
  assert.equal(halves.length, 2);
  let reached = 0;
  for (const half of halves) {
    assert.ok(half.from_s >= reached);
    assert.ok(half.to_s - half.from_s > 0);
    assert.ok(half.to_s - half.from_s <= MATCH_HALF_MAX_S);
    reached = half.to_s;
  }
});

test("its events are inside their half, within what the score allows", () => {
  const halves = request.halves ?? [];
  const events = request.events ?? [];
  const count = (kind: string) => events.filter((event) => event.kind === kind).length;
  for (const event of events) {
    assert.ok(MATCH_EVENT_KINDS.includes(event.kind));
    assert.equal(event.half === null, event.second === null);
    if (event.half !== null && event.second !== null) {
      const half = halves[event.half - 1];
      assert.ok(half && event.second <= half.to_s - half.from_s);
    }
  }
  // One added at the end, on the summary, has no time.
  assert.ok(events.some((event) => event.half === null));
  assert.ok(count("goal") + count("assist") <= request.score_us);
  assert.ok(count("yellow") <= MATCH_CARDS_MAX.yellow);
  assert.ok(count("red") <= MATCH_CARDS_MAX.red);
});

// The pitch of a match and the pitches near a point (part B5a). The same
// fixtures are checked by the API's test_matches.py and test_pitches.py.

/** Metres east and north of `origin`, as the API's plane. */
function plane(origin: PitchCorner, [lat, lon]: PitchCorner): [number, number] {
  const r = 6_371_000;
  const rad = Math.PI / 180;
  return [
    (lon - origin[1]) * rad * r * Math.cos(origin[0] * rad),
    (lat - origin[0]) * rad * r,
  ];
}

function sides(corners: readonly PitchCorner[]): number[] {
  const xy = corners.map((corner) => plane(corners[0], corner));
  return xy.map((here, i) => {
    const next = xy[(i + 1) % xy.length];
    return Math.hypot(next[0] - here[0], next[1] - here[1]);
  });
}

function corners(xy: readonly PitchCorner[]): number[] {
  const points = xy.map((corner) => plane(xy[0], corner));
  return points.map((here, i) => {
    const before = points[(i + 3) % 4];
    const after = points[(i + 1) % 4];
    const a = [before[0] - here[0], before[1] - here[1]];
    const b = [after[0] - here[0], after[1] - here[1]];
    const cos =
      (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]));
    return (Math.acos(cos) * 180) / Math.PI;
  });
}

test("the example pitch is four right corners, sides within the limits", () => {
  const pitch = matchPitch as MatchPitch;
  assert.ok(PITCH_SOURCES.includes(pitch.source));
  assert.equal(pitch.corners.length, 4);
  for (const side of sides(pitch.corners)) {
    assert.ok(side >= PITCH_SIDE_MIN_M && side <= PITCH_SIDE_MAX_M);
  }
  for (const angle of corners(pitch.corners)) {
    assert.ok(Math.abs(angle - 90) <= PITCH_ANGLE_SLACK_DEG);
  }
  const withPitch: MatchRequest = { ...request, pitch };
  assert.equal(withPitch.pitch?.source, "osm");
});

// The heat map of a match (part B5d). The same fixture is checked by the
// API's test_matches.py.
test("the example heat map: one whole number of seconds per zone, with its pitch", () => {
  const heat = matchHeat as { pitch: MatchPitch; heat: number[] };
  assert.equal(heat.heat.length, MATCH_HEAT_COLUMNS * MATCH_HEAT_ROWS);
  for (const seconds of heat.heat) {
    assert.ok(Number.isInteger(seconds) && seconds >= 0);
    assert.ok(seconds <= MATCH_HEAT_ZONE_MAX_S);
  }
  assert.deepEqual(heat.pitch, matchPitch);
  const withHeat: MatchRequest = { ...(match as MatchRequest), ...heat };
  assert.equal(withHeat.heat?.length, 96);
});

test("the pitches near a point: the nearest first, long side first", () => {
  const near = nearPitches as Pitches;
  assert.equal(near.pitches.length, 2);
  let reached = 0;
  for (const pitch of near.pitches) {
    assert.ok(PITCH_SPORTS.includes(pitch.sport));
    assert.match(pitch.id, /^(way|relation)\/\d+$/);
    assert.ok(pitch.distance_m >= reached && pitch.distance_m <= PITCH_NEAR_M);
    reached = pitch.distance_m;
    const [long, short] = sides(pitch.corners);
    assert.ok(long >= short);
    assert.ok(Math.abs(long - pitch.length_m) < 0.5);
    assert.ok(Math.abs(short - pitch.width_m) < 0.5);
  }
});
