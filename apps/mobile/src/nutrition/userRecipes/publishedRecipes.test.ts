import type { MemoryDisk } from "../photo/memoryDisk";
import {
  forgetPublished,
  forgetPublishedOf,
  forgetPublishedRecipes,
  keepPublished,
  PUBLISHED_FILE,
  type PublishedRecipe,
  publishedListFrom,
  publishedOf,
} from "./publishedRecipes";

// What this phone knows of its recipes on MuW (TASK-564 part C1): which
// post is whose recipe, and what was sent of it.

jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const FILE = `file:///documents/${PUBLISHED_FILE}`;

afterEach(() => {
  forgetPublishedRecipes();
  disk.files.clear();
  disk.state.failing = false;
});

const ONE: PublishedRecipe = {
  id: "mine-1",
  owner: 7,
  key: "rc5m8q2w7x3k",
  postId: "5b0e9c41-7a2d-4f36-8c1e-2d9f6a4b7e03",
  sent: '{"name":"Soup"}',
  photos: ["recipe-1-a.jpg"],
};

test("a recipe that went is kept on the phone, with its key and its post", () => {
  expect(publishedOf("mine-1", 7)).toBeNull();
  expect(keepPublished(ONE)).toBe(true);
  expect(publishedOf("mine-1", 7)).toEqual(ONE);
  expect(JSON.parse(disk.files.get(FILE)!)).toEqual([ONE]);
  // Read again from the phone, as after the app is closed.
  forgetPublishedRecipes();
  expect(publishedOf("mine-1", 7)).toEqual(ONE);
});

test("a save cut short after the file was emptied forgets no recipe on MuW", () => {
  expect(keepPublished(ONE)).toBe(true);
  // A full phone, or the app closed between the two steps of a write.
  disk.files.set(FILE, "");
  forgetPublishedRecipes();
  expect(publishedOf("mine-1", 7)).toEqual(ONE);
  // The save after it writes over nothing it has not read.
  expect(keepPublished({ ...ONE, owner: 8 })).toBe(true);
  forgetPublishedRecipes();
  expect(publishedOf("mine-1", 7)).toEqual(ONE);
  expect(publishedOf("mine-1", 8)).not.toBeNull();
});

test("what is kept is of the account that published", () => {
  keepPublished(ONE);
  expect(publishedOf("mine-1", 8)).toBeNull();
  expect(publishedOf("mine-1", null)).toBeNull();
  keepPublished({ ...ONE, owner: 8, key: "zz5m8q2w7x3k" });
  expect(publishedOf("mine-1", 7)!.key).toBe("rc5m8q2w7x3k");
  expect(publishedOf("mine-1", 8)!.key).toBe("zz5m8q2w7x3k");
});

test("kept again, a recipe has one line: the last", () => {
  keepPublished(ONE);
  keepPublished({ ...ONE, photos: ["recipe-1-a.jpg", "recipe-1-b.jpg"] });
  expect(JSON.parse(disk.files.get(FILE)!)).toHaveLength(1);
  expect(publishedOf("mine-1", 7)!.photos).toHaveLength(2);
});

test("a recipe taken off MuW is forgotten, for that account only", () => {
  keepPublished(ONE);
  keepPublished({ ...ONE, owner: 8 });
  expect(forgetPublished("mine-1", 7)).toBe(true);
  expect(publishedOf("mine-1", 7)).toBeNull();
  expect(publishedOf("mine-1", 8)).not.toBeNull();
  // Nothing to forget: nothing is written.
  disk.state.failing = true;
  expect(forgetPublished("mine-9", 7)).toBe(true);
});

test("an account leaving the phone: all of its lines go, no other's", () => {
  keepPublished(ONE);
  keepPublished({ ...ONE, id: "mine-2" });
  keepPublished({ ...ONE, owner: 8 });
  expect(forgetPublishedOf(7)).toBe(true);
  expect(publishedOf("mine-1", 7)).toBeNull();
  expect(publishedOf("mine-2", 7)).toBeNull();
  expect(JSON.parse(disk.files.get(FILE)!)).toEqual([{ ...ONE, owner: 8 }]);
  // Nothing of that account: nothing is written.
  disk.state.failing = true;
  expect(forgetPublishedOf(7)).toBe(true);
});

test("a full phone: the line is known until the app closes, and it says so", () => {
  disk.state.failing = true;
  expect(keepPublished(ONE)).toBe(false);
  expect(publishedOf("mine-1", 7)).toEqual(ONE);
});

test("what does not read as a line is left out", () => {
  expect(publishedListFrom("no")).toEqual([]);
  expect(
    publishedListFrom([
      ONE,
      null,
      { ...ONE, id: "soup" },
      { ...ONE, id: "mine-2", owner: "7" },
      { ...ONE, id: "mine-3", key: "" },
      { ...ONE, id: "mine-4", photos: [1] },
      // Twice the same recipe of the same account: the first.
      { ...ONE, key: "another00key" },
      { ...ONE, id: "mine-5", more: "left out" },
    ]),
  ).toEqual([ONE, { ...ONE, id: "mine-5" }]);
  disk.files.set(FILE, "{not json");
  expect(publishedOf("mine-1", 7)).toBeNull();
});
