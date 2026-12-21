import type { Language } from "../i18n/languages";
import { decimalIn } from "../i18n/translate";
import type { Units } from "../units/units";
import { foodNameIn } from "./foodNames";
import { type Weekday, WEEKDAYS } from "./localDay";
import { MEALS, type WeekPlan } from "./plan";

/**
 * The shopping list of «My plan» (TASK-637): the foods of the plan's days
 * added up, one line a food. MuW decides nothing here: it adds up what the
 * user (or their dietitian) wrote, as they wrote it. A cooked food stays
 * cooked, a food written under two names stays on two lines.
 */

/** Which days are added up: the whole week, or today to Sunday (the
 * user's choice, «Sì, settimana intera»: the whole week first). */
export type Span = "week" | "today";

/** A line of the list: a food and all its grams in the days. */
export type ShoppingItem = {
  /** The food's key: the same food is the same line. */
  key: string;
  /** In the app's language; a food of the user's keeps its own name. */
  name: string;
  /** Whole grams, added up. */
  grams: number;
};

/** The days `span` adds up when today is `today`. */
export function daysOf(span: Span, today: Weekday): readonly Weekday[] {
  return span === "week" ? WEEKDAYS : WEEKDAYS.slice(WEEKDAYS.indexOf(today));
}

/** The foods of `days` of `plan`, added up by food, in the alphabetical
 * order of `language` (the user's choice). */
export function shoppingItems(
  plan: WeekPlan,
  days: readonly Weekday[],
  language: Language,
): ShoppingItem[] {
  const items = new Map<string, ShoppingItem>();
  for (const day of days) {
    for (const meal of MEALS) {
      for (const portion of plan[day][meal]) {
        const item = items.get(portion.food.key);
        if (item === undefined) {
          items.set(portion.food.key, {
            key: portion.food.key,
            name: foodNameIn(portion.food, language),
            grams: portion.grams,
          });
        } else {
          item.grams += portion.grams;
        }
      }
    }
  }
  return [...items.values()].sort(
    (a, b) =>
      a.name.localeCompare(b.name, language, { sensitivity: "base" }) ||
      a.key.localeCompare(b.key),
  );
}

/** `items` with the ticked ones at the bottom, each part in its order. */
export function withTickedLast(
  items: readonly ShoppingItem[],
  ticked: ReadonlySet<string>,
): ShoppingItem[] {
  return [
    ...items.filter((item) => !ticked.has(item.key)),
    ...items.filter((item) => ticked.has(item.key)),
  ];
}

const GRAMS_PER_OZ = 28.349523125;
const OZ_PER_LB = 16;
const GRAMS_PER_KG = 1000;

function tenths(value: number, unit: string, language: Language): string {
  const rounded = Math.round(value * 10) / 10;
  const number = Number.isInteger(rounded)
    ? String(rounded)
    : decimalIn(language, rounded, 1);
  return `${number} ${unit}`;
}

/** The amount as the list writes it, like the water of the diary: grams
 * under a kilogram («350 g»), then kilograms to a tenth («1,2 kg»); with
 * miles, whole ounces under a pound («12 oz»), then pounds («2.6 lb»). */
export function amountText(grams: number, units: Units, language: Language): string {
  if (units === "mi") {
    const oz = Math.max(1, Math.round(grams / GRAMS_PER_OZ));
    return oz < OZ_PER_LB
      ? `${oz} oz`
      : tenths(grams / GRAMS_PER_OZ / OZ_PER_LB, "lb", language);
  }
  return grams < GRAMS_PER_KG
    ? `${grams} g`
    : tenths(grams / GRAMS_PER_KG, "kg", language);
}

/** A line of the list: «Chicken breast · 1,2 kg». */
export function itemText(item: ShoppingItem, units: Units, language: Language): string {
  return `${item.name} · ${amountText(item.grams, units, language)}`;
}

/** What «Share» sends: `title`, then a line for each food still to buy;
 * null when there is none (everything ticked, or no food). */
export function shareText(
  title: string,
  items: readonly ShoppingItem[],
  ticked: ReadonlySet<string>,
  units: Units,
  language: Language,
): string | null {
  const left = items.filter((item) => !ticked.has(item.key));
  if (left.length === 0) {
    return null;
  }
  return [title, ...left.map((item) => `– ${itemText(item, units, language)}`)].join(
    "\n",
  );
}
