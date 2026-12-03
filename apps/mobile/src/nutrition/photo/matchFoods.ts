import { type Food, searchText } from "../foods";
import { FOOD_TABLE } from "../foodTable";
import { portionsKcal } from "../intake";
import { type Portion, portionOf } from "../plan";
import type { FoodPhotoItem } from "./foodPhotoApi";

/**
 * From what the model saw to foods of the table (TASK-489 part M, ADR-0397
 * note 10): the model says a few plain English words («cooked pasta») and
 * grams; the food, and so every calorie, is one of the app's own table,
 * found here by its English name. A name with no food stays without one:
 * the page says so and opens the search. Nothing is made up, and nothing
 * reaches the diary before the user has seen the list.
 *
 * Not the search of «Add food» (foods.ts): that one looks for letters
 * inside names, right for someone typing («egg» also finds «Eggplant»).
 * Here whole words are compared, plural or not, and how a food is cooked
 * only chooses between foods that share the rest of the name.
 */

/** Words that say nothing of which food it is. */
const FILLER = new Set([
  "a",
  "an",
  "and",
  "chopped",
  "crispy",
  "diced",
  "fresh",
  "homemade",
  "in",
  "of",
  "piece",
  "plain",
  "slice",
  "sliced",
  "some",
  "the",
  "with",
]);

/** How a food is cooked or kept, as the table writes it. */
const STATES: { readonly [word: string]: string } = {
  baked: "baked",
  boiled: "boiled",
  canned: "canned",
  cooked: "cooked",
  dried: "dried",
  dry: "dry",
  fried: "fried",
  grilled: "grilled",
  mashed: "mashed",
  raw: "raw",
  roast: "roasted",
  roasted: "roasted",
  scrambled: "scrambled",
  smoked: "smoked",
  steamed: "cooked",
  uncooked: "raw",
};

/** A food on a plate is ready to eat: with no word on how it is cooked, the
 * table's «raw» and «dry» come last. */
const NOT_READY = new Set(["raw", "dry"]);

/** Other names of a word of the table. */
const SAME_AS: { readonly [word: string]: string } = {
  aubergine: "eggplant",
  bun: "bread",
  burger: "hamburger",
  courgette: "zucchini",
  fusilli: "pasta",
  macaroni: "pasta",
  penne: "pasta",
  prawn: "shrimp",
  spaghetti: "pasta",
  toast: "bread",
};

/** Alone, these name foods too far apart to choose one («cheese» is
 * cottage cheese or Swiss cheese): the user picks. */
const TOO_WIDE = new Set(["bean", "cheese", "fish", "meat", "nut", "sauce"]);

/** A word without its plural: «berries» and «berry», «eggs» and «egg»,
 * «tomatoes» and «tomato», «cookies» and «cookie» become the same. */
export function singular(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.length > 3 && word.endsWith("ie")) {
    return `${word.slice(0, -2)}y`;
  }
  if (word.length > 4 && /(o|ch|sh|x|ss)es$/.test(word)) {
    return word.slice(0, -2);
  }
  if (word.length > 3 && /[^su]s$/.test(word)) {
    return word.slice(0, -1);
  }
  return word;
}

type Words = {
  /** The words that say which food it is. */
  core: readonly string[];
  /** The same, as they were written. */
  written: readonly string[];
  /** How it is cooked or kept. */
  states: readonly string[];
  /** What the thing is: the last word before the first comma («Rice,
   * white, cooked» is rice, «Rice cakes» are cakes); null with no word. */
  head: string | null;
};

/** `aliases`: for what the model said, not for the table's own names. */
function wordsOf(name: string, aliases: boolean): Words {
  const core: string[] = [];
  const written: string[] = [];
  const states: string[] = [];
  let head: string | null = null;
  searchText(name)
    .split(",")
    .forEach((part, at) => {
      for (const raw of part.split(/[^a-z0-9]+/)) {
        if (raw === "" || FILLER.has(raw)) {
          continue;
        }
        const state = STATES[raw];
        if (state !== undefined) {
          states.push(state);
          continue;
        }
        const single = singular(raw);
        const word = (aliases ? SAME_AS[single] : undefined) ?? single;
        core.push(word);
        written.push(raw);
        if (at === 0) {
          head = word;
        }
      }
    });
  return { core, written, states, head };
}

const read = new WeakMap<readonly Food[], readonly Words[]>();

function namesOf(foods: readonly Food[]): readonly Words[] {
  let names = read.get(foods);
  if (names === undefined) {
    names = foods.map((food) => wordsOf(food.name, false));
    read.set(foods, names);
  }
  return names;
}

/**
 * Lower is closer; compared from the first number on:
 * - `state`: with a word on how it is cooked, a food that is not cooked
 *   so; with none, a food that is «raw» or «dry»;
 * - `other`: a food that is something else with the word in its name
 *   («rice» is not «Rice cakes», «corn» is not «Corn oil»);
 * - `extra`: the words of the food's name that were not said;
 * - `kept`: with no word on how it is cooked, a food that has one;
 * - `later`: a name that does not begin with the first word looked for;
 * - `inexact`: the words said that the name writes otherwise;
 * - `index`: the order of the table.
 */
type Score = readonly [
  state: number,
  other: number,
  extra: number,
  kept: number,
  later: number,
  inexact: number,
  index: number,
];

function closer(a: Score, b: Score): boolean {
  for (let at = 0; at < a.length; at += 1) {
    if (a[at] !== b[at]) {
      return a[at] < b[at];
    }
  }
  return false;
}

function best(
  wanted: readonly string[],
  asked: Words,
  foods: readonly Food[],
): Food | null {
  const last = wanted[wanted.length - 1];
  const head = asked.head !== null && wanted.includes(asked.head) ? asked.head : last;
  const names = namesOf(foods);
  const said = asked.states.length > 0;
  let food: Food | null = null;
  let score: Score | null = null;
  for (let index = 0; index < names.length; index += 1) {
    const name = names[index];
    if (!wanted.every((word) => name.core.includes(word))) {
      continue;
    }
    const state = said
      ? asked.states.every((word) => name.states.includes(word))
        ? 0
        : 1
      : name.states.some((word) => NOT_READY.has(word))
        ? 1
        : 0;
    const other = name.head === head ? 0 : 1;
    const extra = name.core.filter((word) => !wanted.includes(word)).length;
    const kept = !said && name.states.length > 0 ? 1 : 0;
    const later = name.core[0] === wanted[0] ? 0 : 1;
    const inexact = asked.written.filter((word) => !name.written.includes(word)).length;
    const here: Score = [state, other, extra, kept, later, inexact, index];
    if (score === null || closer(here, score)) {
      food = foods[index];
      score = here;
    }
  }
  return food;
}

/**
 * The food of `foods` that `name` means, or null. Every word of the name
 * that says which food it is must be a word of the food's name; with none
 * found, the words in front are left out one at a time («garlic bread» is
 * bread; «chicken soup» is no chicken: the last word is what the thing
 * is). Among the foods that fit: first how it is cooked, then the food
 * that is the thing said and not something made with it, then the name
 * with the fewest other words, then the order of the table.
 */
export function matchFood(
  name: string,
  foods: readonly Food[] = FOOD_TABLE,
): Food | null {
  const asked = wordsOf(name, true);
  for (let from = 0; from < asked.core.length; from += 1) {
    const wanted = asked.core.slice(from);
    if (wanted.length === 1 && TOO_WIDE.has(wanted[0])) {
      return null;
    }
    const food = best(wanted, asked, foods);
    if (food !== null) {
      return food;
    }
  }
  return null;
}

/** A line of the list to check: what the model said, and the food of the
 * table it means; null when the table has none. */
export type PhotoRow = {
  /** The model's words, shown when no food was found. */
  name: string;
  /** Whole grams: the model's guess until the user rewrites it. */
  grams: number;
  food: Food | null;
};

/** The list to check, in the model's order. */
export function rowsOf(
  items: readonly FoodPhotoItem[],
  foods: readonly Food[] = FOOD_TABLE,
): PhotoRow[] {
  return items.map((item) => ({
    name: item.name,
    grams: item.grams,
    food: matchFood(item.name, foods),
  }));
}

/** What «Add to diary» writes: the lines with a food, as portions like any
 * other. A line without one writes nothing. */
export function portionsOf(rows: readonly PhotoRow[]): Portion[] {
  const portions: Portion[] = [];
  for (const row of rows) {
    const portion = row.food === null ? null : portionOf(row.food, row.grams);
    if (portion !== null) {
      portions.push(portion);
    }
  }
  return portions;
}

/** «Total (est.)»: the kilocalories of the lines with a food, counted by
 * the app from the table as for any meal (intake.ts). */
export function rowsKcal(rows: readonly PhotoRow[]): number {
  return portionsKcal(portionsOf(rows));
}
