import { csvField, separatorOf } from "../air/logbookCsv";
import type { WeighIn } from "../body/weighIns";
import type { Language } from "../i18n/languages";
import { decimalIn } from "../i18n/translate";
import { foodNameIn } from "./foodNames";
import { kcalOf } from "./foods";
import type { LocalDay } from "./localDay";
import { type DayMeals, type Meal, MEALS, type Portion } from "./plan";
import { isNamelessQuick, isQuick } from "./quickAdd";

/**
 * «Send to my dietitian» (TASK-648, ADR-0397 precisazione 15): the week of
 * the diary as a CSV file, made on the phone and sent by the user through
 * the phone's share sheet. The user's answers of 2026-12-22:
 * - one line a food, by day and meal, in the order the page shows them;
 *   nine columns — date, meal, food, amount, unit, kcal, protein, carbs,
 *   fat — with the headings in the app's language (answers 3 and 4);
 * - protein, carbs and fat left empty for a food that lacks one of them,
 *   as the page leaves it out of the macros (`macrosOf`);
 * - grams always in g, water in ml, weight in kg, whatever the app's units;
 * - no lines of totals: the dietitian adds up in her own spreadsheet;
 * - after a day's meals, its water (the day's total) and its weigh-in, when
 *   the day has them; a day with nothing written is left out;
 * - a «Quick add» (TASK-629) with its name, or «Quick add» without one,
 *   and no grams: its 100 g are only how it is kept, not what was eaten.
 * The file is written as the logbook's (TASK-617): UTF-8 with a BOM, «;»
 * where the language writes a decimal comma, quotes as RFC 4180.
 */

/** The words of the file, already in the app's language. */
export type DiaryLabels = {
  date: string;
  meal: string;
  food: string;
  amount: string;
  unit: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
  meals: { readonly [M in Meal]: string };
  water: string;
  weight: string;
  /** The name of a «Quick add» written without one. */
  quickAdd: string;
};

export type DiaryCsvInput = {
  /** The days of the week chosen, in order. */
  days: readonly LocalDay[];
  /** What was written on a day; no portion for a day with nothing. */
  mealsOn: (day: LocalDay) => DayMeals;
  /** The water of a day, in millilitres; 0 with none. */
  waterMl: (day: LocalDay) => number;
  weighIns: readonly WeighIn[];
  labels: DiaryLabels;
  /** The app's language: the foods' names, the decimals, the separator. */
  language: Language;
};

const BOM = "﻿";
const LINE = "\r\n";

function whole(value: number): string {
  return String(Math.round(value));
}

/** Protein, carbs and fat of a portion in whole grams; three empty fields
 * when the food lacks one of them: half a food would mislead. */
function macroFields(portion: Portion): string[] {
  const { proteinPer100g, carbsPer100g, fatPer100g } = portion.food;
  if (proteinPer100g === null || carbsPer100g === null || fatPer100g === null) {
    return ["", "", ""];
  }
  return [proteinPer100g, carbsPer100g, fatPer100g].map((per100) =>
    whole((per100 * portion.grams) / 100),
  );
}

/** The lines of the file under its headings, as fields; none for a week
 * with nothing written. */
export function diaryRows(input: DiaryCsvInput): string[][] {
  const { days, mealsOn, waterMl, weighIns, labels, language } = input;
  const weighInOn = new Map(weighIns.map((one) => [one.day, one.kg]));
  const rows: string[][] = [];
  for (const day of days) {
    const meals = mealsOn(day);
    for (const meal of MEALS) {
      for (const portion of meals[meal]) {
        const quick = isQuick(portion.food);
        rows.push([
          day,
          labels.meals[meal],
          isNamelessQuick(portion.food)
            ? labels.quickAdd
            : foodNameIn(portion.food, language),
          quick ? "" : String(portion.grams),
          quick ? "" : "g",
          whole(kcalOf(portion.food, portion.grams)),
          ...macroFields(portion),
        ]);
      }
    }
    const ml = waterMl(day);
    if (ml > 0) {
      rows.push([day, labels.water, "", whole(ml), "ml", "", "", "", ""]);
    }
    const kg = weighInOn.get(day);
    if (kg !== undefined) {
      rows.push([
        day,
        labels.weight,
        "",
        decimalIn(language, kg, 1),
        "kg",
        "",
        "",
        "",
        "",
      ]);
    }
  }
  return rows;
}

/** The whole file, BOM and all, ending with a line break; null for a week
 * with nothing written: no empty file is sent. */
export function diaryCsv(input: DiaryCsvInput): string | null {
  const rows = diaryRows(input);
  if (rows.length === 0) {
    return null;
  }
  const { labels, language } = input;
  const separator = separatorOf(language);
  const line = (fields: readonly string[]) =>
    fields.map((field) => csvField(field, separator)).join(separator);
  const head = line([
    labels.date,
    labels.meal,
    labels.food,
    labels.amount,
    labels.unit,
    labels.kcal,
    labels.protein,
    labels.carbs,
    labels.fat,
  ]);
  return `${BOM}${[head, ...rows.map(line)].join(LINE)}${LINE}`;
}

/** «MuW-food-diary-2026-12-14.csv», with the Monday of the week sent (the
 * user's answer 5): in English in every language, as the logbook's. */
export function diaryFileName(monday: LocalDay): string {
  return `MuW-food-diary-${monday}.csv`;
}
