import { food, PASTA, plate } from "../day/day.testing";
import { NO_MEALS, type Portion } from "../plan";
import {
  type AddedRecipe,
  firstRows,
  foodState,
  lastIndexOf,
  recipePortionsIn,
  rowKey,
  withMeal,
  withMissing,
  without,
  withRow,
} from "./addedNow";

// The rows of the new «Add food» (TASK-694 part A2), without the page.

const APPLE = "usda-171688";
const BREAD = "usda-172688";
const NONE: ReadonlyMap<string, Portion> = new Map();

/** «usda-1 150»: a row in short. */
function said(rows: readonly Portion[]): string[] {
  return rows.map((row) => `${rowKey(row.food)} ${row.grams}`);
}

test("a row is its food, and a plate with no name its numbers", () => {
  expect(rowKey(food(PASTA, 100).food)).toBe(PASTA);
  expect(rowKey(plate("Pizza out", 900).food)).toBe("quick:pizza out");
  const one = rowKey(plate("", 300).food);
  expect(one).not.toBe(rowKey(plate("", 450).food));
  expect(one).not.toBe(rowKey(plate("", 300, [10, 20, 5]).food));
  expect(one).toBe(rowKey(plate("", 300).food));
});

test("a food twice in a meal is the last one written", () => {
  const meal = [food(PASTA, 80), food(APPLE, 150), food(PASTA, 40)];
  expect(lastIndexOf(meal, food(PASTA, 1).food)).toBe(2);
  expect(lastIndexOf(meal, food(BREAD, 1).food)).toBe(-1);
});

test("a food is added, written before, or new", () => {
  const pasta = food(PASTA, 180);
  const again = { at: "again", portion: { food: pasta.food, grams: 90 } };
  expect(foodState(pasta.food, [pasta], [], NONE)).toEqual({
    at: "added",
    portion: pasta,
  });
  // Its row first: this visit may have changed its grams.
  const last = new Map([[PASTA, food(PASTA, 200)]]);
  expect(foodState(pasta.food, [], [food(PASTA, 90)], last)).toEqual(again);
  expect(foodState(pasta.food, [], [], new Map([[PASTA, food(PASTA, 90)]]))).toEqual(
    again,
  );
  expect(foodState(pasta.food, [], [food(APPLE, 90)], NONE)).toEqual({ at: "new" });
});

test("a food written before comes as it is now, with the grams of then", () => {
  const then = food(PASTA, 180);
  const now = { ...then.food, name: "Pasta, mine", kcalPer100g: 160 };
  expect(foodState(now, [], [then], NONE)).toEqual({
    at: "again",
    portion: { food: now, grams: 180 },
  });
});

test("a food written keeps its row where it is; a new one goes on top", () => {
  const rows = [food(APPLE, 150), food(PASTA, 180), food(BREAD, 60)];
  expect(said(withRow(rows, food(PASTA, 90)))).toEqual([
    `${APPLE} 150`,
    `${PASTA} 90`,
    `${BREAD} 60`,
  ]);
  expect(said(withRow(rows.slice(0, 1), food(PASTA, 90)))).toEqual([
    `${PASTA} 90`,
    `${APPLE} 150`,
  ]);
});

test("a plate that changes its name keeps its row, and has one alone", () => {
  const rows = [plate("Pizza", 900), food(APPLE, 150), plate("Pizza out", 700)];
  const changed = withRow(rows, plate("Pizza out", 950), rows[0].food);
  expect(changed.map((row) => rowKey(row.food))).toEqual(["quick:pizza out", APPLE]);
  expect(changed[0].food.kcalPer100g).toBe(950);
});

test("the foods with no row go on top, each once, and the rest stays", () => {
  const rows = [food(APPLE, 150)];
  const more = [food(PASTA, 180), food(APPLE, 90), food(PASTA, 20)];
  expect(said(withMissing(rows, more))).toEqual([`${PASTA} 180`, `${APPLE} 150`]);
  expect(withMissing(rows, [])).toEqual(rows);
});

test("the page opens on what the meal has too, the latest first", () => {
  const nameless = plate("", 300);
  const rows = firstRows(
    [food(APPLE, 150)],
    [food(APPLE, 150), food(PASTA, 180), nameless],
  );
  expect(rows.map((row) => rowKey(row.food))).toEqual([
    rowKey(nameless.food),
    PASTA,
    APPLE,
  ]);
});

test("what a recipe wrote is known by the recipe and by its meal", () => {
  const oil = food(PASTA, 10);
  const added: AddedRecipe[] = [
    { id: "soup", meal: "dinner", portions: [oil] },
    { id: "soup", meal: "lunch", portions: [food(APPLE, 1)] },
    { id: "salad", meal: "dinner", portions: [food(BREAD, 1)] },
  ];
  expect(recipePortionsIn(added, "soup", "dinner")).toEqual([oil]);
  expect(recipePortionsIn(added, "soup", "snacks")).toEqual([]);
});

test("portions are taken out by themselves, never by their food", () => {
  const mine = food(PASTA, 10);
  const recipes = food(PASTA, 10);
  const apple = food(APPLE, 150);
  expect(without([recipes, apple, mine], [recipes])).toEqual([apple, mine]);
  expect(without([recipes, apple, mine], [recipes])[1]).toBe(mine);
  // The same portion twice: once each time, the last first.
  expect(without([mine, apple, mine], [mine])).toEqual([mine, apple]);
  // One that is gone already takes nothing.
  expect(without([apple], [mine])).toEqual([apple]);
});

test("a meal written leaves the others as they are", () => {
  const day = { ...NO_MEALS, lunch: [food(PASTA, 180)], dinner: [food(APPLE, 150)] };
  const next = withMeal(day, "dinner", []);
  expect(next.dinner).toEqual([]);
  expect(next.lunch).toBe(day.lunch);
});
