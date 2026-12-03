import assert from "node:assert/strict";
import { test } from "node:test";

import board from "../fixtures/ski-resort-board.json" with { type: "json" };
import lines from "../fixtures/ski-resort-lines.json" with { type: "json" };
import mine from "../fixtures/ski-resort-mine.json" with { type: "json" };
import weather from "../fixtures/ski-resort-weather.json" with { type: "json" };
import {
  SKI_BOARD_ROWS_MAX,
  SKI_LINE_POINTS_MAX,
  SKI_RESORT_MISSING_MAX,
  type SkiResortBoard,
  type SkiResortLine,
  type SkiResortLines,
  type SkiResortMine,
  type SkiResortWeather,
} from "../src/index.ts";

// The same JSON is validated by the API's test_ski_resort_mine.py,
// test_ski_resort_lines.py, test_ski_resort_board.py and
// test_ski_resorts_api.py (TASK-549 part B).

test("one's own days at a resort and the named pistes and lifts used", () => {
  const body: SkiResortMine = mine;
  for (const names of [body.pistes, body.lift_names]) {
    assert.ok(names.done <= names.total);
    assert.ok(names.missing.length <= SKI_RESORT_MISSING_MAX);
    assert.ok(names.missing.length <= names.total - names.done);
  }
  assert.ok(body.days_with_parts <= body.days);
  assert.equal(body.covered, body.pistes.total + body.lift_names.total > 0);
});

test("the lines of a resort, a lift from the bottom up", () => {
  const all: SkiResortLine[] = lines.lines.map((line) => {
    assert.ok(line.kind === "lift" || line.kind === "piste");
    const points = line.points.map(([lat, lon]): [number, number] => [lat, lon]);
    return { ...line, kind: line.kind, points };
  });
  const body: SkiResortLines = { ...lines, lines: all };
  for (const line of body.lines) {
    assert.ok(line.points.length >= 2);
    assert.ok(line.points.length <= SKI_LINE_POINTS_MAX);
    if (line.area) {
      assert.deepEqual(line.points[0], line.points.at(-1));
    }
  }
  assert.ok(body.lines.every((line) => line.name !== null || !line.done));
});

test("the board, the most metres first, one row is mine", () => {
  const body: SkiResortBoard = board;
  assert.ok(body.rows.length <= SKI_BOARD_ROWS_MAX);
  const metres = body.rows.map((row) => row.vertical_m);
  assert.deepEqual(
    metres,
    [...metres].sort((a, b) => b - a),
  );
  assert.ok(body.rows.filter((row) => row.me).length <= 1);
  assert.ok(body.rows.every((row) => !("email" in row.user)));
});

test("the weather's days are seven, and an app before them reads past", () => {
  const forecast = weather as SkiResortWeather;
  for (const side of [forecast.base, forecast.top]) {
    assert.ok(side !== null);
    const days = side.days ?? [];
    assert.equal(days.length, 7);
    const dates = days.map((day) => day.day);
    assert.deepEqual(dates, [...dates].sort());
    for (const day of days) {
      assert.ok(day.fresh_snow_cm <= day.precipitation_mm + 1e-9);
      if (day.low_c !== null && day.high_c !== null) {
        assert.ok(day.low_c <= day.high_c);
      }
    }
    // Without `days` it is the weather of before.
    const { days: _left, ...before } = side;
    assert.ok(Array.isArray(before.hours));
  }
});
