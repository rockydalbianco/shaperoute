import assert from "node:assert/strict";
import { test } from "node:test";

import cuts from "../fixtures/group-shape-pieces.json" with { type: "json" };
import runRequest from "../fixtures/group-shape-piece-run-request.json" with { type: "json" };
import run from "../fixtures/group-shape-piece-run.json" with { type: "json" };
import request from "../fixtures/group-shape-request.json" with { type: "json" };
import shape from "../fixtures/group-shape.json" with { type: "json" };
import shapes from "../fixtures/group-shapes.json" with { type: "json" };
import {
  GROUP_SHAPE_DAYS_DEFAULT,
  GROUP_SHAPE_DAYS_MAX,
  GROUP_SHAPE_DAYS_MIN,
  GROUP_SHAPE_PIECE_COVERED,
  GROUP_SHAPE_PIECES_MAX,
  GROUP_SHAPE_PIECES_MIN,
  GROUP_SHAPE_TITLE_MAX,
  type GroupShape,
  type GroupShapePieceRun,
  type GroupShapePieceRunRequest,
  type GroupShapeRequest,
  type GroupShapes,
  groupShapePiecesOf,
  type LatLon,
} from "../src/index.ts";

// The same fixtures are checked by the API's test_group_shapes.py and
// test_group_shape_rules.py (TASK-602, ADR-0468).

test("the phone cuts a route as the API does", () => {
  const points = cuts.points as unknown as LatLon[];
  for (const cut of cuts.cuts) {
    assert.deepEqual(groupShapePiecesOf(points, cut.n), cut.pieces);
  }
  assert.throws(() => groupShapePiecesOf(points, 0), RangeError);
  assert.throws(() => groupShapePiecesOf(points.slice(0, 1), 2), RangeError);
});

test("the example shape's pieces are the cut of its line", () => {
  const body = shape as unknown as GroupShape;
  const cut = groupShapePiecesOf(body.points, body.pieces.length);
  assert.deepEqual(
    body.pieces.map((piece) => piece.points),
    cut,
  );
  assert.deepEqual(
    body.pieces.map((piece) => piece.n),
    [1, 2, 3],
  );
  assert.equal(
    body.pieces_done,
    body.pieces.filter((piece) => piece.state === "done").length,
  );
  // A free piece has nobody; the others say who.
  for (const piece of body.pieces) {
    assert.equal(piece.person === null, piece.state === "free");
  }
});

test("the example request is within the limits", () => {
  const body = request as unknown as GroupShapeRequest;
  assert.ok(body.title.length >= 1 && body.title.length <= GROUP_SHAPE_TITLE_MAX);
  assert.ok(
    body.pieces >= GROUP_SHAPE_PIECES_MIN && body.pieces <= GROUP_SHAPE_PIECES_MAX,
  );
  const days = body.days ?? GROUP_SHAPE_DAYS_DEFAULT;
  assert.ok(days >= GROUP_SHAPE_DAYS_MIN && days <= GROUP_SHAPE_DAYS_MAX);
  assert.equal(GROUP_SHAPE_DAYS_DEFAULT, 7);
});

test("the list and the run answer hold together", () => {
  const list = shapes as GroupShapes;
  assert.equal(list.shapes[0].id, (shape as unknown as GroupShape).id);
  for (const card of list.shapes) {
    assert.ok(card.pieces_done <= card.pieces);
    assert.ok(["going", "done", "over", "cancelled"].includes(card.status));
  }
  assert.match((runRequest as GroupShapePieceRunRequest).key, /^[a-z0-9]{8,40}$/);
  const answer = run as unknown as GroupShapePieceRun;
  assert.equal(answer.done, answer.covered >= GROUP_SHAPE_PIECE_COVERED);
});
