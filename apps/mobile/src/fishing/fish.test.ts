import { FISH } from "./fish";

test("the 15 fish, in the order the user approved", () => {
  expect(FISH).toEqual([
    "brown_trout",
    "rainbow_trout",
    "marble_trout",
    "lake_brown_trout",
    "char",
    "whitefish",
    "pike",
    "perch",
    "largemouth_bass",
    "carp",
    "tench",
    "chub",
    "rudd",
    "eel",
    "wels_catfish",
  ]);
  expect(new Set(FISH).size).toBe(15);
});
