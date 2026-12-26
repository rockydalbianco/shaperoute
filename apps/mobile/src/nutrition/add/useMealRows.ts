import { useMemo, useState } from "react";
import { AccessibilityInfo } from "react-native";

import { selectionFeel } from "../../haptics/haptics";
import { t } from "../../i18n";
import type { Food } from "../foods";
import type { LocalDay } from "../localDay";
import { recipeVersion } from "../ownRecipes";
import { type DayMeals, type Meal, MEALS, type Portion, withPortion } from "../plan";
import { withPortionAt } from "../quickAdd";
import { oneServing } from "../recipeMath";
import type { Recipe } from "../recipes";
import { mealsOn, recentFor, useNutrition, writeDay } from "../useNutrition";
import {
  type AddedRecipe,
  firstRows,
  type FoodState,
  foodState,
  lastIndexOf,
  recipePortionsIn,
  rowKey,
  withMeal,
  withMissing,
  without,
  withRow,
} from "./addedNow";
import { lastPortions } from "./lastPortions";

/** The meal «Add food» is on, what it holds and what a touch writes in it. */
export type MealRows = {
  meal: Meal;
  /** What is in the meal now. */
  inMeal: readonly Portion[];
  /** The foods of «Recent», as they are now. */
  recent: readonly Food[];
  stateOf: (food: Food) => FoodState;
  /** The title touched: from here on it writes in another meal. */
  changeMeal: (meal: Meal) => void;
  add: (portion: Portion) => void;
  takeAway: (portion: Portion) => void;
  /** `portion` in the place of `written`: other grams, other numbers. */
  change: (written: Portion, portion: Portion) => void;
  recipeAdded: (recipe: Recipe) => boolean;
  addRecipe: (recipe: Recipe) => void;
  takeRecipeAway: (recipe: Recipe) => void;
  /** The recipe's own page was open over this one, on a day that was
   * `before`: what its «Add to diary» wrote is added now too. */
  recipeClosed: (recipe: Recipe, before: DayMeals) => void;
};

function rowsAt(day: LocalDay, meal: Meal): readonly Portion[] {
  return firstRows(recentFor(day, meal), mealsOn(day)[meal]);
}

/**
 * The rows of the new «Add food» (TASK-694 part A2) and what they write.
 * Every touch writes in the diary at once, starting from the diary as it is
 * at that moment, with a portion of its own: a food «again» is never the
 * portion of the day it comes from.
 *
 * The rows of «Recent» are the ones the page opened on, for as long as it
 * is on the same meal: a food taken away keeps its row, with «+» and its
 * grams, and a new one goes on top. Under the finger nothing moves.
 */
export function useMealRows(day: LocalDay, first: Meal): MealRows {
  const { ownFoods, ownRecipes } = useNutrition();
  const [meal, setMeal] = useState(first);
  const [rows, setRows] = useState(() => rowsAt(day, first));
  const [recipes, setRecipes] = useState<readonly AddedRecipe[]>([]);
  const last = useMemo(() => lastPortions(mealsOn, day, meal), [day, meal]);
  const inMeal = mealsOn(day)[meal];

  /** One of the user's foods as they rewrote it; the one of the row for a
   * food they deleted that the meal still has, and none for any other. */
  function asItIsNow(food: Food): Food | null {
    if (food.source !== "own") {
      return food;
    }
    return (
      ownFoods.foods.find((own) => own.key === food.key) ??
      (lastIndexOf(inMeal, food) >= 0 ? food : null)
    );
  }

  /** Food on the plate: a light touch of the phone, and the word for who
   * does not see the «✓». */
  function sayAdded() {
    selectionFeel();
    AccessibilityInfo.announceForAccessibility(t("Added@@food"));
  }

  function write(portions: readonly Portion[]) {
    writeDay(day, withMeal(mealsOn(day), meal, portions));
  }

  return {
    meal,
    inMeal,
    recent: rows.flatMap(({ food }) => asItIsNow(food) ?? []),
    stateOf: (food) => foodState(food, inMeal, rows, last),
    changeMeal(next) {
      setMeal(next);
      setRows(rowsAt(day, next));
    },
    add(portion) {
      writeDay(day, withPortion(mealsOn(day), meal, { ...portion }));
      setRows((before) => withRow(before, portion));
      sayAdded();
    },
    takeAway(portion) {
      write(without(mealsOn(day)[meal], [portion]));
    },
    change(written, portion) {
      const next = { ...portion };
      const meals = mealsOn(day);
      writeDay(day, withPortionAt(meals, meal, meals[meal].lastIndexOf(written), next));
      setRows((before) => withRow(before, next, written.food));
      setRecipes((before) =>
        before.map((recipe) => ({
          ...recipe,
          portions: recipe.portions.map((one) => (one === written ? next : one)),
        })),
      );
    },
    recipeAdded: ({ id }) =>
      recipePortionsIn(recipes, id, meal).some((portion) => inMeal.includes(portion)),
    addRecipe(recipe) {
      const { version } = recipeVersion(recipe, ownRecipes);
      const portions = oneServing(version.ingredients, version.servings).map(
        (portion) => ({ ...portion }),
      );
      write([...mealsOn(day)[meal], ...portions]);
      setRecipes((before) => [...before, { id: recipe.id, meal, portions }]);
      // Its ingredients are foods of the meal as any: they have a row too.
      setRows((before) => withMissing(before, portions));
      sayAdded();
    },
    takeRecipeAway({ id }) {
      const portions = recipePortionsIn(recipes, id, meal);
      const left = without(mealsOn(day)[meal], portions);
      write(left);
      setRecipes((before) =>
        before.filter((recipe) => recipe.id !== id || recipe.meal !== meal),
      );
      // A food that only the recipe brought was never eaten: its row goes.
      const brought = new Set(portions.map(({ food }) => rowKey(food)));
      setRows((before) =>
        before.filter(
          ({ food }) =>
            !brought.has(rowKey(food)) ||
            last.has(rowKey(food)) ||
            lastIndexOf(left, food) >= 0,
        ),
      );
    },
    recipeClosed({ id }, before) {
      // «Add to diary» puts its foods after the ones of the meal it asks.
      const meals = mealsOn(day);
      const wrote = (each: Meal) => meals[each].slice(before[each].length);
      setRecipes((known) => [
        ...known,
        ...MEALS.flatMap((each) => {
          const portions = wrote(each);
          return portions.length === 0 ? [] : [{ id, meal: each, portions }];
        }),
      ]);
      setRows((known) => withMissing(known, wrote(meal)));
    },
  };
}
