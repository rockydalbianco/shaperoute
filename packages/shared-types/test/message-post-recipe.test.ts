import assert from "node:assert/strict";
import { test } from "node:test";

import planCard from "../fixtures/message-post-plan.json" with { type: "json" };
import recipeCard from "../fixtures/message-post-recipe.json" with { type: "json" };
import postExample from "../fixtures/message-post.json" with { type: "json" };
import { RECIPE_SOURCE, RECIPES_READ, type MessagePostCard } from "../src/index.ts";

// A member's recipe published, sent in a message (TASK-564 part D): the card
// of a post without a run, with the recipe's name and its cover. The same
// JSON is validated by the API's test_message_posts.py. Only an app that
// says RECIPES_READ is given one.
const card: MessagePostCard = recipeCard as MessagePostCard;

test("a recipe sent in a message has a card with its name and its cover", () => {
  assert.equal(card.source, RECIPE_SOURCE);
  assert.equal(card.name, "Lemon risotto");
  assert.equal(card.distance_m, 0);
  assert.deepEqual(card.preview, []);
  assert.ok(card.cover);
  // The address carries the photo's version: a new photo, a new address.
  assert.match(card.cover.url, new RegExp(`^/drawings/${card.id}/photos/1\\?v=\\d+$`));
  assert.ok(card.cover.width > 0 && card.cover.height > 0);
  assert.equal(RECIPES_READ, "recipes");
});

test("every other card has no cover, and the same fields", () => {
  const run = postExample.messages[0]?.attachment.post;
  assert.ok(run);
  assert.equal(run.cover, null);
  assert.equal(planCard.cover, null);
  assert.deepEqual(Object.keys(run).sort(), Object.keys(recipeCard).sort());
  assert.deepEqual(Object.keys(planCard).sort(), Object.keys(recipeCard).sort());
});
