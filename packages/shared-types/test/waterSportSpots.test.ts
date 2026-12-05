import assert from "node:assert/strict";
import { test } from "node:test";

import detail from "../fixtures/water-sport-spot.json" with { type: "json" };
import box from "../fixtures/water-sport-spots.json" with { type: "json" };
import {
  WATER_SPORT_SPOTS_MAX,
  WATER_SPOT_KINDS,
  WATER_SPOT_SPORTS,
  type WaterSportSpot,
  type WaterSportSpotDetail,
  type WaterSportSpots,
} from "../src/waterSportSpots.ts";

// The answers of water_sport_spots.py (TASK-533 part E), as the app reads them.
const spots = box as WaterSportSpots;
const one = detail as WaterSportSpotDetail;
const ATTRIBUTION = "© OpenStreetMap contributors";

function checkSpot(spot: WaterSportSpot): void {
  assert.ok(Number.isInteger(spot.id) && spot.id > 0);
  assert.ok((WATER_SPOT_KINDS as readonly string[]).includes(spot.kind));
  assert.ok(spot.lat >= -90 && spot.lat <= 90);
  assert.ok(spot.lon >= -180 && spot.lon <= 180);
  assert.match(spot.osm_url, /^https:\/\/www\.openstreetmap\.org\/(node|way)\/\d+$/);
  // At least one of the four, in their order, each once.
  assert.ok(spot.sports.length >= 1);
  const order = spot.sports.map((s) => WATER_SPOT_SPORTS.indexOf(s));
  assert.ok(order.every((i) => i >= 0));
  assert.deepEqual(
    order,
    [...new Set(order)].sort((a, b) => a - b),
  );
  // A club and a marina are sailing's.
  if (spot.kind !== "spot") {
    assert.ok(spot.sports.includes("sailing"));
  }
}

test("a box gives its spots with the attribution", () => {
  assert.equal(spots.attribution, ATTRIBUTION);
  assert.equal(spots.more, false);
  assert.ok(spots.spots.length <= WATER_SPORT_SPOTS_MAX);
  for (const spot of spots.spots) {
    checkSpot(spot);
  }
  assert.deepEqual([...new Set(spots.spots.map((s) => s.kind))].sort(), [
    "club",
    "marina",
    "spot",
  ]);
});

test("a spot may come without a name or a place", () => {
  const bare = spots.spots[2];
  assert.equal(bare.name, null);
  assert.equal(bare.place, null);
});

test("a spot's page counts the asker's outings there", () => {
  assert.equal(one.attribution, ATTRIBUTION);
  checkSpot(one.spot);
  assert.ok(one.outings_here === null || Number.isInteger(one.outings_here));
  assert.equal(one.outings_here, 4);
});
