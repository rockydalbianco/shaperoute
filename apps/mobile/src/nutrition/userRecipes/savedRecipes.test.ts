import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import type { CommunityRecipe, CommunityRecipes } from "@shaperoute/shared-types";

import type { MemoryDisk } from "../photo/memoryDisk";
import {
  copyOf,
  forgetSavedRecipes,
  isSaved,
  postedOfCopy,
  SAVED_FILE,
  SAVED_MAX,
  savedListFrom,
  saveRecipe,
  unsaveRecipe,
} from "./savedRecipes";

// «Save» on a member's recipe (TASK-564 part C1, the user's choice of
// 2026-12-05): a copy on this phone, with the author's name and without the
// photos, that stays when the recipe leaves MuW.

jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const FILE = `file:///documents/${SAVED_FILE}`;
const [RISOTTO, PORRIDGE] = (list as CommunityRecipes).recipes;

afterEach(() => {
  forgetSavedRecipes();
  disk.files.clear();
  disk.state.failing = false;
});

test("a saved copy keeps the recipe and the author's name, not the photos", () => {
  expect(isSaved(RISOTTO.id)).toBe(false);
  expect(saveRecipe(RISOTTO)).toBe(true);
  expect(isSaved(RISOTTO.id)).toBe(true);
  const kept = JSON.parse(disk.files.get(FILE)!) as unknown[];
  expect(kept).toEqual([
    {
      id: RISOTTO.id,
      author: RISOTTO.author,
      publishedAt: RISOTTO.published_at,
      recipe: RISOTTO.recipe,
    },
  ]);
  expect(JSON.stringify(kept)).not.toMatch(/photos|\/drawings\//);
});

test("the copy is read again from the phone, and shown as a recipe with no photo", () => {
  saveRecipe(PORRIDGE);
  forgetSavedRecipes();
  expect(isSaved(PORRIDGE.id)).toBe(true);
  const copy = savedListFrom(JSON.parse(disk.files.get(FILE)!))[0];
  expect(postedOfCopy(copy)).toEqual({
    ...PORRIDGE,
    photos: [],
  });
  expect(copy.author.username).toBe("bob");
});

test("saved twice a recipe has one copy, the last; «Remove from saved» takes it away", () => {
  saveRecipe(RISOTTO);
  saveRecipe(PORRIDGE);
  const renamed: CommunityRecipe = {
    ...RISOTTO,
    recipe: { ...RISOTTO.recipe, name: "Lemon risotto, again" },
  };
  saveRecipe(renamed);
  const kept = savedListFrom(JSON.parse(disk.files.get(FILE)!));
  expect(kept.map((one) => one.recipe.name)).toEqual([
    "Porridge della domenica",
    "Lemon risotto, again",
  ]);
  expect(unsaveRecipe(RISOTTO.id)).toBe(true);
  expect(isSaved(RISOTTO.id)).toBe(false);
  expect(isSaved(PORRIDGE.id)).toBe(true);
  // Nothing to take away: nothing is written.
  disk.state.failing = true;
  expect(unsaveRecipe("no-such")).toBe(true);
});

test("a full phone: «Save» says it did not keep", () => {
  disk.state.failing = true;
  expect(saveRecipe(RISOTTO)).toBe(false);
});

test("the phone keeps the last copies, no more than its limit", () => {
  const many = Array.from({ length: SAVED_MAX + 3 }, (_, index) => ({
    ...copyOf(RISOTTO),
    id: `post-${index}`,
  }));
  const kept = savedListFrom(many);
  expect(kept).toHaveLength(SAVED_MAX);
  expect(kept[0].id).toBe("post-3");
});

test("what does not read as a copy is left out", () => {
  const good = copyOf(RISOTTO);
  expect(savedListFrom(null)).toEqual([]);
  expect(
    savedListFrom([
      good,
      "soup",
      { ...good, id: "" },
      { ...good, id: "b", author: null },
      { ...good, id: "c", author: { username: "ada" } },
      { ...good, id: "d", recipe: { ...good.recipe, group: "drinks" } },
      { ...good, id: "e", publishedAt: 3 },
      good,
    ]),
  ).toEqual([good]);
});
