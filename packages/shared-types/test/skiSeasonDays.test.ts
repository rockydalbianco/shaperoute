import assert from "node:assert/strict";
import { test } from "node:test";

import skiSeason from "../fixtures/ski-season.json" with { type: "json" };
import skiSeasonDays from "../fixtures/ski-season-days.json" with { type: "json" };
import {
  SKI_DAY_PHOTOS_SHOWN,
  SNOW_TYPES,
  VISIBILITIES,
  type SkiSeason,
  type SkiSeasonDay,
  type SkiSeasonDays,
  type SnowType,
  type Visibility,
} from "../src/index.ts";

// The same JSON is validated by the API's test_ski_season.py and
// test_ski_season_days.py (TASK-549 part A).
const isSnow = (value: string | null): value is SnowType | null =>
  value === null || (SNOW_TYPES as readonly string[]).includes(value);
const isVisibility = (value: string): value is Visibility =>
  (VISIBILITIES as readonly string[]).includes(value);

test("the season says where, the most days first", () => {
  const season: SkiSeason = skiSeason;
  const resorts = season.resorts ?? [];
  assert.ok(resorts.length > 0);
  const days = resorts.map((resort) => resort.days);
  assert.deepEqual(
    days,
    [...days].sort((a, b) => b - a),
  );
  assert.ok(resorts.every((resort) => resort.days >= 1));
  assert.ok(resorts.reduce((sum, resort) => sum + resort.days, 0) <= season.days);
});

test("the days, the latest first, with their numbers and their post", () => {
  const days: SkiSeasonDay[] = skiSeasonDays.days.map((day) => {
    assert.ok(isSnow(day.snow));
    const post =
      day.post === null
        ? null
        : (() => {
            assert.ok(isVisibility(day.post.visibility));
            return { ...day.post, visibility: day.post.visibility };
          })();
    return { ...day, snow: day.snow, post };
  });
  const body: SkiSeasonDays = { ...skiSeasonDays, days };
  const starts = body.days.map((day) => day.started_at);
  assert.deepEqual(starts, [...starts].sort().reverse());
  for (const day of body.days) {
    if (!day.has_parts) {
      assert.equal(day.descents + day.lifts, 0);
      assert.equal(day.top_mps, null);
    }
    if (day.post !== null) {
      assert.ok(day.post.photos.length <= SKI_DAY_PHOTOS_SHOWN);
      assert.ok(day.post.photos.length <= day.post.photo_count);
      if (day.post.visibility === "only_me") {
        assert.equal(day.post.photo_count, 0);
      }
    }
  }
});
