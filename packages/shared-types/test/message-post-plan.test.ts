import assert from "node:assert/strict";
import { test } from "node:test";

import planCard from "../fixtures/message-post-plan.json" with { type: "json" };
import { PLAN_SOURCE, PLANS_READ, type MessagePostCard } from "../src/index.ts";

// A gym plan posted, sent in a message (TASK-562): the card of a post
// without a run. The same JSON is validated by the API's
// test_message_posts.py. Only an app that says PLANS_READ (or ROUTINES_READ
// for a routine) is given one.
const card: MessagePostCard = planCard as MessagePostCard;

test("a plan sent in a message has a card without a line", () => {
  assert.equal(card.source, PLAN_SOURCE);
  assert.equal(card.activity, "gym");
  assert.equal(card.distance_m, 0);
  assert.deepEqual(card.preview, []);
  assert.equal(card.name, "Push, pull, legs");
  assert.equal(PLANS_READ, "plans");
});
