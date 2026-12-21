import assert from "node:assert/strict";
import { test } from "node:test";

import detail from "../fixtures/group-outing.json" with { type: "json" };
import series from "../fixtures/group-run-series.json" with { type: "json" };
import {
  GROUP_SERIES_EVERY_WEEKS,
  type GroupOuting,
  type GroupRunSeries,
  type GroupRunSeriesChange,
  type GroupRunSeriesRequest,
} from "../src/index.ts";

// The outings of a group that repeat (TASK-610 part B2, ADR-0473): the
// example the app's tests read, shaped as group_run_series.py answers;
// test_group_run_series.py validates the same.

test("a repeating outing, as the app reads it", () => {
  const read: GroupRunSeries = series;
  assert.ok(GROUP_SERIES_EVERY_WEEKS.some((weeks) => weeks === read.every_weeks));
  assert.ok(read.weekday >= 1 && read.weekday <= 7);
  assert.match(read.local_time, /^\d{2}:\d{2}$/);
  assert.equal(read.stopped, false);
});

test("the rhythms are every week and every 2 weeks", () => {
  assert.deepEqual([...GROUP_SERIES_EVERY_WEEKS], [1, 2]);
});

test("an outing alone has no series, also from an API of before", () => {
  assert.equal(detail.series_id, null);
  assert.equal(detail.series_n, null);
  assert.equal(detail.series_every_weeks, null);
  const before: Pick<GroupOuting, "series_id" | "series_n" | "series_every_weeks"> =
    {};
  assert.equal(before.series_id, undefined);
});

test("what the app sends for a series", () => {
  const asked: GroupRunSeriesRequest = {
    outing: {
      group_id: series.group_id,
      title: series.title,
      starts_at: "2026-12-29T18:00:00Z",
      meeting_note: null,
      description: null,
      visibility: "group",
      meeting_point: [46.01, 11.3],
      destination: "Lake loop",
      activity: "running",
    },
    every_weeks: 1,
    time_zone: series.time_zone,
  };
  const changed: GroupRunSeriesChange = {
    from_group_run_id: detail.id,
    title: series.title,
    starts_at: "2026-12-29T18:30:00Z",
    meeting_note: null,
    description: null,
    time_zone: series.time_zone,
  };
  assert.equal(asked.every_weeks, 1);
  assert.equal(changed.time_zone, "Europe/Rome");
});
