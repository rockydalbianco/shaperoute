import assert from "node:assert/strict";
import { test } from "node:test";

import answer from "../fixtures/pitch-shape.json" with { type: "json" };
import request from "../fixtures/pitch-shape-request.json" with { type: "json" };
import {
  PITCH_NUMBER_MAX,
  PITCH_NUMBER_MIN,
  PITCH_SHAPES,
  PITCH_WORD_BIG,
  PITCH_WORD_PATTERN,
  PITCH_WORD_SMALL,
  type PitchShape,
  type PitchShapeRequest,
} from "../src/index.ts";

// A drawing on a pitch (TASK-552 part I2, ADR-0436). The same fixtures are
// checked by the API's test_pitch_shapes_api.py.

const asked = request as PitchShapeRequest;
const drawn = answer as PitchShape;

test("the request asks for one thing on a pitch of four corners", () => {
  assert.equal(asked.pitch.corners.length, 4);
  const things = [asked.shape, asked.number, asked.word].filter((x) => x !== undefined);
  assert.equal(things.length, 1);
  assert.ok(asked.number !== undefined);
  assert.ok(asked.number >= PITCH_NUMBER_MIN && asked.number <= PITCH_NUMBER_MAX);
});

test("the answer is a closed route with what was drawn", () => {
  assert.deepEqual(drawn.points[0], drawn.points[drawn.points.length - 1]);
  assert.equal(drawn.number, asked.number);
  assert.equal(drawn.shape, null);
  assert.equal(drawn.word, null);
  assert.ok(drawn.distance_m > 0);
  assert.ok(drawn.rotation_deg > -180 && drawn.rotation_deg <= 180);
});

test("the shapes and the words are the engine's", () => {
  assert.deepEqual([...PITCH_SHAPES], ["heart", "star", "ball", "trophy", "medal"]);
  assert.ok(PITCH_WORD_SMALL < PITCH_WORD_BIG);
  assert.ok(PITCH_WORD_PATTERN.test("GOAL"));
  assert.ok(!PITCH_WORD_PATTERN.test("GO!"));
});
