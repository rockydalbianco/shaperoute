import assert from "node:assert/strict";
import { test } from "node:test";

import drawingGallery from "../fixtures/drawing-gallery.json" with { type: "json" };
import gallerySwitch from "../fixtures/gallery-switch.json" with { type: "json" };
import {
  type DrawingGallery,
  GALLERY_STATES,
  type GallerySwitch,
} from "../src/index.ts";

// The same fixtures are checked by the API's test_gallery.py (TASK-596,
// ADR-0462).

test("a drawing stands in the gallery in one of five ways", () => {
  assert.deepEqual([...GALLERY_STATES], ["in", "soon", "out", "waiting", "kept_out"]);
});

test("the example answers are the API's", () => {
  assert.equal((gallerySwitch as GallerySwitch).gallery, true);
  const kept = drawingGallery as DrawingGallery;
  assert.ok(kept.gallery === null || GALLERY_STATES.includes(kept.gallery));
  assert.equal(kept.gallery, "out");
});
