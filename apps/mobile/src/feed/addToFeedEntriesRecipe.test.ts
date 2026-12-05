import { ADD_TO_FEED_ICONS, addToFeedEntries } from "./addToFeedEntries";

// «Recipe» in the Feed's «+» (TASK-564 part C2, ADR-0442): the last entry,
// there only while the users' recipes are on.

test("off, the entries are the ones of before: no «Recipe»", () => {
  const entries = addToFeedEntries({ record: true, filePicker: true });
  expect(entries.map((entry) => entry.id)).not.toContain("recipe");
  expect(addToFeedEntries({ record: true, filePicker: true, recipe: false })).toEqual(
    entries,
  );
});

test("on, «Recipe» is the last entry, with its line and its sign", () => {
  const entries = addToFeedEntries({ record: true, filePicker: true, recipe: true });
  const last = entries[entries.length - 1];
  expect(last).toEqual({
    id: "recipe",
    title: "Recipe",
    detail: "Share a recipe of yours, with photo and steps",
  });
  // The entries before it did not move.
  expect(entries.slice(0, -1)).toEqual(
    addToFeedEntries({ record: true, filePicker: true }),
  );
  expect(ADD_TO_FEED_ICONS.recipe).toBeDefined();
});
