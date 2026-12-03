import readingExample from "@shaperoute/shared-types/fixtures/food-photo-reading.json";

import type { Food } from "../foods";
import { matchFood, portionsOf, rowsKcal, rowsOf, singular } from "./matchFoods";

// From what the model saw to foods of the table (TASK-489 part M). The
// names are the ones `qwen3-vl:2b` gave in the measure of M1 (docs/AI.md,
// «Le foto del cibo»), with what a person would mean by each.

function named(said: string): string | null {
  return matchFood(said)?.name ?? null;
}

test("a food is found by its whole words, plural or not", () => {
  expect(named("egg")).toBe("Egg");
  expect(named("carrots")).toBe("Carrot");
  expect(named("mushroom")).toBe("Mushrooms");
  expect(named("blueberry")).toBe("Blueberries");
  expect(named("tomatoes")).toBe("Tomato");
  expect(named("peaches")).toBe("Peach");
  expect(named("cookie")).toBe("Butter cookies");
  expect(named("fries")).toBe("French fries");
  expect(named("Chia Seeds")).toBe("Chia seeds");
  expect(named("pita bread")).toBe("Pita bread");
  expect(named("tomato sauce")).toBe("Tomato sauce");
});

test("«berries» is «berry»; a word that only ends in s stays", () => {
  expect(singular("berries")).toBe("berry");
  expect(singular("potatoes")).toBe("potato");
  expect(singular("radishes")).toBe("radish");
  expect(singular("eggs")).toBe("egg");
  expect(singular("hummus")).toBe("hummus");
  expect(singular("swiss")).toBe("swiss");
  expect(singular("pie")).toBe("pie");
});

test("how it is cooked chooses between foods of the same name", () => {
  expect(named("cooked pasta")).toBe("Pasta, cooked");
  expect(named("scrambled eggs")).toBe("Egg, scrambled");
  expect(named("boiled egg")).toBe("Egg, hard-boiled");
  expect(named("roast chicken")).toBe("Chicken, roasted");
  expect(named("grilled chicken")).toBe("Chicken breast, grilled");
  expect(named("mashed potatoes")).toBe("Mashed potatoes");
  expect(named("smoked salmon")).toBe("Smoked salmon");
  expect(named("dried apricots")).toBe("Dried apricots");
});

test("with no word on how it is cooked, the food is ready to eat and plain", () => {
  expect(named("pasta")).toBe("Pasta, cooked");
  expect(named("rice")).toBe("Rice, white, cooked");
  expect(named("sausage")).toBe("Sausage, cooked");
  expect(named("salmon")).toBe("Salmon, cooked");
  expect(named("potato")).toBe("Potato");
  expect(named("apricots")).toBe("Apricot");
  // Only raw in the table: still the food.
  expect(named("veal")).toBe("Veal, raw");
});

test("the food is the thing said, not something made with it", () => {
  expect(named("rice")).not.toBe("Rice cakes");
  expect(named("corn")).toBe("Sweet corn");
  expect(named("milk")).toBe("Milk, whole");
  expect(named("butter")).toBe("Butter");
  expect(named("orange")).toBe("Orange");
  expect(named("beef")).toBe("Ground beef, cooked");
  expect(named("steak")).toBe("Beef steak, grilled");
  expect(named("chicken")).toBe("Chicken, roasted");
  expect(named("cake")).toBe("Sponge cake");
});

test("words that say nothing of the food are left out, other names are known", () => {
  expect(named("crispy potato chips")).toBe("Potato chips");
  expect(named("a slice of fresh bread")).toBe("Bread, white");
  expect(named("toast")).toBe("Bread, white");
  expect(named("bun")).toBe("Bread, white");
  expect(named("spaghetti")).toBe("Pasta, cooked");
  expect(named("prawns")).toBe("Shrimp, cooked");
  expect(named("burger")).toBe("Hamburger");
});

test("with no food of that name, the last words are what the thing is", () => {
  expect(named("garlic bread")).toBe("Bread, white");
  expect(named("chicken soup")).toBeNull();
  expect(named("green salad")).toBeNull();
  expect(named("sushi roll")).toBeNull();
  expect(named("red pepper flakes")).toBeNull();
});

test("a name the table does not have, or one too wide to choose, finds nothing", () => {
  for (const said of ["basil", "cacao", "chives", "soup", "", "   ", "%"]) {
    expect(named(said)).toBeNull();
  }
  for (const said of ["cheese", "fish", "meat", "beans", "grilled fish", "nuts"]) {
    expect(named(said)).toBeNull();
  }
  expect(named("cream cheese")).toBe("Cream cheese");
  expect(named("green beans")).toBe("Green beans");
  expect(named("mozzarella")).toBe("Mozzarella");
});

test("the fixture's list becomes lines, portions and calories counted by the app", () => {
  const rows = rowsOf(readingExample.items);
  expect(rows.map((row) => [row.name, row.grams, row.food?.name ?? null])).toEqual([
    ["cooked pasta", 180, "Pasta, cooked"],
    ["tomato sauce", 90, "Tomato sauce"],
    ["cheese", 15, null],
  ]);
  const portions = portionsOf(rows);
  expect(portions.map((portion) => [portion.food.name, portion.grams])).toEqual([
    ["Pasta, cooked", 180],
    ["Tomato sauce", 90],
  ]);
  const [pasta, sauce] = portions.map((portion) => portion.food);
  expect(rowsKcal(rows)).toBeCloseTo(
    pasta.kcalPer100g * 1.8 + sauce.kcalPer100g * 0.9,
    6,
  );
  expect(rowsKcal([])).toBe(0);
});

test("the foods can be another list; grams that are no portion write nothing", () => {
  const soup: Food = {
    key: "own-1",
    name: "Chicken soup",
    kcalPer100g: 40,
    proteinPer100g: null,
    carbsPer100g: null,
    fatPer100g: null,
    source: "own",
  };
  expect(matchFood("chicken soup", [soup])).toBe(soup);
  expect(portionsOf([{ name: "chicken soup", grams: 0, food: soup }])).toEqual([]);
  expect(portionsOf([{ name: "chicken soup", grams: 250, food: soup }])).toEqual([
    { food: soup, grams: 250 },
  ]);
});
