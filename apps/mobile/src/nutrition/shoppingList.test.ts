import { FOOD_TABLE } from "./foodTable";
import type { Food } from "./foods";
import { NO_MEALS, NO_PLAN, type Portion, type WeekPlan } from "./plan";
import {
  amountText,
  daysOf,
  itemText,
  shareText,
  shoppingItems,
  withTickedLast,
} from "./shoppingList";

// The shopping list of «My plan» (TASK-637): the plan's foods added up,
// one line a food, alphabetical, in the app's units.

function table(key: string): Food {
  const food = FOOD_TABLE.find((one) => one.key === key);
  if (food === undefined) {
    throw new Error(key);
  }
  return food;
}

const CHICKEN = table("usda-171077");
const OATS = table("usda-173904");
const BANANA = table("usda-173944");
const OWN: Food = {
  key: "own-3",
  name: "Granola della nonna",
  kcalPer100g: 450,
  proteinPer100g: null,
  carbsPer100g: null,
  fatPer100g: null,
  source: "own",
};

const at = (food: Food, grams: number): Portion => ({ food, grams });

const PLAN: WeekPlan = {
  ...NO_PLAN,
  mon: { ...NO_MEALS, breakfast: [at(OATS, 50)], lunch: [at(CHICKEN, 300)] },
  wed: {
    ...NO_MEALS,
    breakfast: [at(OATS, 50), at(BANANA, 120)],
    dinner: [at(CHICKEN, 300)],
  },
  sun: { ...NO_MEALS, lunch: [at(CHICKEN, 400)], snacks: [at(OWN, 40)] },
};

test("the whole week is Monday to Sunday; from today, today to Sunday", () => {
  expect(daysOf("week", "wed")).toEqual([
    "mon",
    "tue",
    "wed",
    "thu",
    "fri",
    "sat",
    "sun",
  ]);
  expect(daysOf("today", "wed")).toEqual(["wed", "thu", "fri", "sat", "sun"]);
  expect(daysOf("today", "sun")).toEqual(["sun"]);
  expect(daysOf("today", "mon")).toEqual(daysOf("week", "mon"));
});

test("the same food in other days and meals is one line, its grams added up", () => {
  const items = shoppingItems(PLAN, daysOf("week", "mon"), "en");
  expect(items).toEqual([
    { key: "usda-173944", name: "Banana", grams: 120 },
    { key: "usda-171077", name: "Chicken breast, raw", grams: 1000 },
    { key: "own-3", name: "Granola della nonna", grams: 40 },
    { key: "usda-173904", name: "Rolled oats", grams: 100 },
  ]);
});

test("from today only the days left are added up", () => {
  const items = shoppingItems(PLAN, daysOf("today", "thu"), "en");
  expect(items.map((item) => [item.key, item.grams])).toEqual([
    ["usda-171077", 400],
    ["own-3", 40],
  ]);
});

test("names and order follow the app's language; the user's own food keeps its name", () => {
  const items = shoppingItems(PLAN, daysOf("week", "mon"), "it");
  expect(items.map((item) => item.name)).toEqual([
    "Banana",
    "Fiocchi d'avena",
    "Granola della nonna",
    "Petto di pollo, crudo",
  ]);
});

test("an empty plan has nothing to buy", () => {
  expect(shoppingItems(NO_PLAN, daysOf("week", "mon"), "en")).toEqual([]);
});

test("the ticked foods go to the bottom, each part in its order", () => {
  const items = shoppingItems(PLAN, daysOf("week", "mon"), "en");
  const ticked = new Set(["usda-173944", "own-3"]);
  expect(withTickedLast(items, ticked).map((item) => item.key)).toEqual([
    "usda-171077",
    "usda-173904",
    "usda-173944",
    "own-3",
  ]);
});

test("amounts in kilometres: grams under a kilogram, then kilograms to a tenth", () => {
  expect(amountText(350, "km", "en")).toBe("350 g");
  expect(amountText(999, "km", "en")).toBe("999 g");
  expect(amountText(1000, "km", "en")).toBe("1 kg");
  expect(amountText(1200, "km", "en")).toBe("1.2 kg");
  expect(amountText(1200, "km", "it")).toBe("1,2 kg");
  expect(amountText(2549, "km", "de")).toBe("2,5 kg");
});

test("amounts in miles: whole ounces under a pound, then pounds to a tenth", () => {
  expect(amountText(340, "mi", "en")).toBe("12 oz");
  expect(amountText(5, "mi", "en")).toBe("1 oz");
  expect(amountText(454, "mi", "en")).toBe("1 lb");
  expect(amountText(1180, "mi", "en")).toBe("2.6 lb");
  expect(amountText(1180, "mi", "fr")).toBe("2,6 lb");
});

test("a line is the food's name and its amount", () => {
  expect(itemText({ key: "k", name: "Chicken breast", grams: 1200 }, "km", "it")).toBe(
    "Chicken breast · 1,2 kg",
  );
});

test("«Share» sends the title and the foods not ticked yet", () => {
  const items = shoppingItems(PLAN, daysOf("week", "mon"), "en");
  expect(shareText("Shopping list", items, new Set(["usda-173944"]), "km", "en")).toBe(
    [
      "Shopping list",
      "– Chicken breast, raw · 1 kg",
      "– Granola della nonna · 40 g",
      "– Rolled oats · 100 g",
    ].join("\n"),
  );
});

test("«Share» has nothing to send with everything ticked or no food", () => {
  const items = shoppingItems(PLAN, daysOf("week", "mon"), "en");
  const all = new Set(items.map((item) => item.key));
  expect(shareText("Shopping list", items, all, "km", "en")).toBeNull();
  expect(shareText("Shopping list", [], new Set(), "km", "en")).toBeNull();
});
