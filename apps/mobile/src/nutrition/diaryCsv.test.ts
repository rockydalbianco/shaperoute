import {
  type DiaryCsvInput,
  type DiaryLabels,
  diaryCsv,
  diaryFileName,
  diaryRows,
} from "./diaryCsv";
import { FOOD_TABLE } from "./foodTable";
import type { Food } from "./foods";
import type { LocalDay } from "./localDay";
import { type DayMeals, NO_MEALS } from "./plan";

// «Send to my dietitian» (TASK-648): the week of the diary as a CSV, one
// line a food, then the day's water and weigh-in; no totals.

function table(key: string): Food {
  const food = FOOD_TABLE.find((one) => one.key === key);
  if (food === undefined) {
    throw new Error(key);
  }
  return food;
}

// Rolled oats: 379 kcal, 13.2 g protein, 67.7 g carbs, 6.5 g fat in 100 g.
const OATS = table("usda-173904");
// Chicken breast, raw: 120 kcal, 22.5 g protein, 0 g carbs, 2.6 g fat.
const CHICKEN = table("usda-171077");
const OWN: Food = {
  key: "own-3",
  name: "Granola, homemade",
  kcalPer100g: 450,
  proteinPer100g: null,
  carbsPer100g: null,
  fatPer100g: null,
  source: "own",
};

const LABELS: DiaryLabels = {
  date: "Date",
  meal: "Meal",
  food: "Food",
  amount: "Amount",
  unit: "Unit",
  kcal: "kcal",
  protein: "Protein (g)",
  carbs: "Carbs (g)",
  fat: "Fat (g)",
  meals: { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snacks: "Snacks" },
  water: "Water",
  weight: "Weight",
  quickAdd: "Quick add",
};

const DIARY: { [day: LocalDay]: DayMeals } = {
  "2026-12-14": {
    ...NO_MEALS,
    // Written dinner first: the file keeps the page's order of meals.
    dinner: [{ food: CHICKEN, grams: 150 }],
    breakfast: [
      { food: OATS, grams: 60 },
      { food: OWN, grams: 40 },
    ],
  },
  "2026-12-16": { ...NO_MEALS, snacks: [{ food: OWN, grams: 30 }] },
};

function input(over: Partial<DiaryCsvInput> = {}): DiaryCsvInput {
  return {
    days: ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"],
    mealsOn: (day) => DIARY[day] ?? NO_MEALS,
    waterMl: (day) => (day === "2026-12-14" ? 1500 : day === "2026-12-17" ? 250 : 0),
    weighIns: [
      { day: "2026-12-10", kg: 73.25 },
      { day: "2026-12-14", kg: 72.4 },
    ],
    labels: LABELS,
    language: "en",
    ...over,
  };
}

test("one line a food by day and meal, then the day's water and weigh-in", () => {
  expect(diaryRows(input())).toEqual([
    ["2026-12-14", "Breakfast", "Rolled oats", "60", "g", "227", "8", "41", "4"],
    ["2026-12-14", "Breakfast", "Granola, homemade", "40", "g", "180", "", "", ""],
    ["2026-12-14", "Dinner", "Chicken breast, raw", "150", "g", "180", "34", "0", "4"],
    ["2026-12-14", "Water", "", "1500", "ml", "", "", "", ""],
    ["2026-12-14", "Weight", "", "72.4", "kg", "", "", "", ""],
    ["2026-12-16", "Snacks", "Granola, homemade", "30", "g", "135", "", "", ""],
    // A day with water alone is in the file too.
    ["2026-12-17", "Water", "", "250", "ml", "", "", "", ""],
  ]);
});

test("a weigh-in outside the week is not in the file", () => {
  const rows = diaryRows(input({ days: ["2026-12-14"] }));
  expect(rows.filter((row) => row[1] === "Weight")).toEqual([
    ["2026-12-14", "Weight", "", "72.4", "kg", "", "", "", ""],
  ]);
});

test("the file: BOM, headings, «,» in English, a line break at the end", () => {
  const text = diaryCsv(input({ days: ["2026-12-16"] }));
  expect(text).toBe(
    "﻿Date,Meal,Food,Amount,Unit,kcal,Protein (g),Carbs (g),Fat (g)\r\n" +
      '2026-12-16,Snacks,"Granola, homemade",30,g,135,,,\r\n',
  );
});

test("in Italian: the foods' names, «;» and the decimal comma", () => {
  const text = diaryCsv(
    input({
      days: ["2026-12-14"],
      language: "it",
      labels: { ...LABELS, weight: "Peso", water: "Acqua" },
    }),
  );
  expect(text).toContain("2026-12-14;Breakfast;Fiocchi d'avena;60;g;227;8;41;4\r\n");
  expect(text).toContain("2026-12-14;Breakfast;Granola, homemade;40;g;180;;;\r\n");
  expect(text).toContain("2026-12-14;Peso;;72,4;kg;;;;\r\n");
});

test("a name a spreadsheet would run as a formula is kept as text", () => {
  const formula: Food = { ...OWN, key: "own-9", name: "=1+1" };
  const text = diaryCsv(
    input({
      days: ["2026-12-15"],
      mealsOn: () => ({ ...NO_MEALS, lunch: [{ food: formula, grams: 10 }] }),
    }),
  );
  expect(text).toContain(",'=1+1,");
});

test("a «Quick add» has its name or «Quick add», its calories and no grams", () => {
  const pizza: Food = {
    key: "quick:pizza out",
    name: "Pizza out",
    kcalPer100g: 850,
    proteinPer100g: 30,
    carbsPer100g: 100,
    fatPer100g: 35,
    source: "quick",
  };
  const nameless: Food = { ...pizza, key: "quick:", name: "", proteinPer100g: null };
  const rows = diaryRows(
    input({
      days: ["2026-12-15"],
      mealsOn: () => ({
        ...NO_MEALS,
        dinner: [
          { food: pizza, grams: 100 },
          { food: nameless, grams: 100 },
        ],
      }),
    }),
  );
  expect(rows).toEqual([
    ["2026-12-15", "Dinner", "Pizza out", "", "", "850", "30", "100", "35"],
    ["2026-12-15", "Dinner", "Quick add", "", "", "850", "", "", ""],
  ]);
});

test("a week with nothing written makes no file", () => {
  const empty = input({ mealsOn: () => NO_MEALS, waterMl: () => 0, weighIns: [] });
  expect(diaryRows(empty)).toEqual([]);
  expect(diaryCsv(empty)).toBeNull();
});

test("the file is named after the Monday of the week", () => {
  expect(diaryFileName("2026-12-14")).toBe("MuW-food-diary-2026-12-14.csv");
});
