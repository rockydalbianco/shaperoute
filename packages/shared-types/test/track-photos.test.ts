import assert from "node:assert/strict";
import { test } from "node:test";

import imported from "../fixtures/drawing-details-imported.json" with { type: "json" };
import photos from "../fixtures/drawing-details-photos.json" with { type: "json" };
import type { Drawing, TrackPhotosSwitch } from "../src/index.ts";

// The same JSON is validated by the API's test_track_photos.py (TASK-525 A).

test("a drawing with a line says others may make a photo with it", () => {
  const seen = imported as unknown as Drawing;
  assert.equal(seen.track_photo, true);
});

test("a post of photos only has no line to put on a photo", () => {
  assert.equal((photos as { track_photo?: boolean }).track_photo, false);
});

test("the switch takes one thing", () => {
  const off: TrackPhotosSwitch = { track_photos: false };
  assert.deepEqual(Object.keys(off), ["track_photos"]);
});
