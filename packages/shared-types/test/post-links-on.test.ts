import assert from "node:assert/strict";
import { test } from "node:test";

import photos from "../fixtures/drawing-details-photos.json" with { type: "json" };
import imported from "../fixtures/feed-imported.json" with { type: "json" };
import type { DrawingDetail, FeedPost } from "../src/index.ts";

// The same JSON is validated by the API's test_post_links_on.py (TASK-482 E).

test("a post with no link on the site may still offer its link in the app", () => {
  const seen = photos as unknown as DrawingDetail;
  assert.equal(seen.linkable, false);
  assert.equal(seen.post_links_on, true);
});

test("a post in the Feed says it too", () => {
  const [post] = imported.posts as unknown as FeedPost[];
  assert.equal(post?.post_links_on, true);
});
