import { Fragment, type ReactElement, type ReactNode, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../../i18n";
import type { Language } from "../../i18n/languages";
import {
  color,
  font,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Hairline } from "../../ui/Hairline";
import { PillButton } from "../../ui/PillButton";
import { SectionCard } from "../../ui/SectionCard";
import { Tap } from "../../ui/Tap";
import { foodsFor } from "../AddFoodSheet";
import { type Food, searchText } from "../foods";
import { type OwnRecipes, recipeVersion } from "../ownRecipes";
import type { Meal } from "../plan";
import { perServing } from "../recipeMath";
import { type Recipe, type RecipeGroup, RECIPES } from "../recipes";
import { recipeTextIn } from "../recipeTexts";
import { rowKey } from "./addedNow";
import { FoodRow, RecipeRow } from "./FoodRow";
import type { MealRows } from "./useMealRows";

/** The lists of «Add food», in the order of their tabs. */
export const ADD_TABS = ["recent", "mine", "recipes"] as const;

export type AddTab = (typeof ADD_TABS)[number];

// In English; shown with t() in the app's language.
const TAB_NAMES: { readonly [T in AddTab]: string } = {
  recent: tLater("Recent"),
  mine: tLater("My foods"),
  recipes: tLater("Recipes"),
};

const GROUP_NAMES: { readonly [G in RecipeGroup]: string } = {
  breakfast: tLater("Breakfast"),
  first: tLater("First courses"),
  second: tLater("Main courses"),
  desserts: tLater("Desserts"),
  snacks: tLater("Snacks"),
};

/** The groups of the recipes for a meal: the dishes most often eaten at it
 * before the others. None is left out. */
const GROUPS_AT: { readonly [M in Meal]: readonly RecipeGroup[] } = {
  breakfast: ["breakfast", "snacks", "desserts", "first", "second"],
  lunch: ["first", "second", "desserts", "breakfast", "snacks"],
  dinner: ["first", "second", "desserts", "breakfast", "snacks"],
  snacks: ["snacks", "desserts", "breakfast", "first", "second"],
};

/** How many of one's own foods the list shows at first, and how many more
 * at each «Show more»: as the weigh-ins (`WeightPage.tsx`, TASK-538). */
export const MINE_SHOWN = 30;

/** What the rows of every list say and do. */
export type ListProps = {
  rows: MealRows;
  language: Language;
  /** The name of a food touched. */
  onOpen: (food: Food) => void;
};

/** The same, for a list that has recipes. */
export type RecipeListProps = Omit<ListProps, "onOpen"> & {
  ownRecipes: OwnRecipes;
  onOpenRecipe: (recipe: Recipe) => void;
};

/** The tabs over the lists: Recent, My foods, Recipes. */
export function AddTabs({ tab, onTab }: { tab: AddTab; onTab: (tab: AddTab) => void }) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {ADD_TABS.map((each) => {
        const chosen = each === tab;
        return (
          <Tap
            key={each}
            style={[styles.tab, chosen && styles.tabOn]}
            onPress={() => onTab(each)}
            accessibilityRole="tab"
            accessibilityState={{ selected: chosen }}
            testID={`add-food-tab-${each}`}
          >
            <Text style={[styles.tabName, chosen && styles.tabNameOn]}>
              {t(TAB_NAMES[each])}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

/** The foods of the diary, each with the grams of the last time. */
export function RecentList(props: ListProps) {
  const foods = props.rows.recent;
  if (foods.length === 0) {
    return <NoneYet>{t("Foods you add to your diary show up here.")}</NoneYet>;
  }
  return <Foods {...props} foods={foods} testID="add-food-recent" />;
}

/** The foods the user wrote, by name. */
export function MineList({
  ownFoods,
  onOwn,
  ...props
}: ListProps & {
  ownFoods: readonly Food[];
  /** «Add my own food», where there is none yet. */
  onOwn: () => void;
}) {
  const [shown, setShown] = useState(MINE_SHOWN);
  if (ownFoods.length === 0) {
    return (
      <NoneYet
        action={
          <PillButton
            kind="secondary"
            label={t("Add my own food")}
            onPress={onOwn}
            style={styles.action}
            testID="add-food-first-own"
          />
        }
      >
        {t("No foods of yours yet. Add the first one.")}
      </NoneYet>
    );
  }
  const byName = [...ownFoods].sort((one, other) =>
    one.name.localeCompare(other.name, props.language),
  );
  return (
    <>
      <Foods {...props} foods={byName.slice(0, shown)} testID="add-food-mine" />
      {byName.length > shown && (
        <PillButton
          kind="neutral"
          label={t("Show more")}
          onPress={() => setShown(shown + MINE_SHOWN)}
          testID="add-food-mine-more"
        />
      )}
    </>
  );
}

/** MuW's recipes in their groups, the ones of the meal first. */
export function RecipesList(props: RecipeListProps) {
  return (
    <>
      {GROUPS_AT[props.rows.meal].map((group) => (
        <Recipes
          key={group}
          {...props}
          title={t(GROUP_NAMES[group])}
          recipes={RECIPES.filter((recipe) => recipe.group === group)}
          testID={`add-food-recipes-${group}`}
        />
      ))}
    </>
  );
}

/** The recipes whose name holds every word of `query`. */
export function recipesFor(query: string, language: Language): Recipe[] {
  const words = searchText(query).split(" ").filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  return RECIPES.filter((recipe) => {
    const name = searchText(recipeTextIn(recipe, language).name);
    return words.every((word) => name.includes(word));
  });
}

/**
 * What is found for `query`: the foods, the user's own and the table's, as
 * in the sheet of before; then the recipes of that name, so that who looks
 * for a dish from the tab of the recipes finds it.
 */
export function FoundList({
  query,
  ownFoods,
  onOpen,
  ...props
}: ListProps & RecipeListProps & { query: string; ownFoods: readonly Food[] }) {
  const { rows, language } = props;
  const foods = foodsFor(query, ownFoods, language);
  const recipes = recipesFor(query, language);
  return (
    <>
      {foods.length === 0 && recipes.length === 0 && (
        <NoneYet>{t("No food found.")}</NoneYet>
      )}
      {foods.length > 0 && (
        <Foods
          rows={rows}
          language={language}
          onOpen={onOpen}
          foods={foods}
          marked
          testID="add-food-found"
        />
      )}
      {recipes.length > 0 && (
        <Recipes
          {...props}
          title={t("Recipes")}
          recipes={recipes}
          testID="add-food-found-recipes"
        />
      )}
    </>
  );
}

function Foods({
  rows,
  language,
  onOpen,
  foods,
  marked,
  testID,
}: ListProps & { foods: readonly Food[]; marked?: boolean; testID: string }) {
  return (
    <RowsCard
      rows={foods.map((food) => (
        <FoodRow
          key={rowKey(food)}
          food={food}
          state={rows.stateOf(food)}
          language={language}
          marked={marked}
          onAdd={rows.add}
          onTakeAway={rows.takeAway}
          onOpen={onOpen}
        />
      ))}
      testID={testID}
    />
  );
}

/** Some recipes under their title, each with what a serving holds, on the
 * user's version when they changed it. */
function Recipes({
  rows,
  language,
  ownRecipes,
  onOpenRecipe,
  title,
  recipes,
  testID,
}: RecipeListProps & {
  title: string;
  recipes: readonly Recipe[];
  testID: string;
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.heading} accessibilityRole="header">
        {title}
      </Text>
      <RowsCard
        rows={recipes.map((recipe) => {
          const { version } = recipeVersion(recipe, ownRecipes);
          return (
            <RecipeRow
              key={recipe.id}
              recipe={recipe}
              kcal={perServing(version.ingredients, version.servings)?.kcal ?? null}
              added={rows.recipeAdded(recipe)}
              language={language}
              onAdd={() => rows.addRecipe(recipe)}
              onTakeAway={() => rows.takeRecipeAway(recipe)}
              onOpen={() => onOpenRecipe(recipe)}
            />
          );
        })}
        testID={testID}
      />
    </View>
  );
}

/** Rows in one card, a thin line between two. */
function RowsCard({ rows, testID }: { rows: readonly ReactElement[]; testID: string }) {
  return (
    <SectionCard style={styles.card} testID={testID}>
      {rows.map((row, index) => (
        <Fragment key={row.key}>
          {index > 0 && <Hairline />}
          {row}
        </Fragment>
      ))}
    </SectionCard>
  );
}

/** A list with nothing in it: why, and what can be done. */
function NoneYet({ children, action }: { children: string; action?: ReactNode }) {
  return (
    <SectionCard testID="add-food-none">
      <Text style={styles.none}>{children}</Text>
      {action}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  // On a second line where the language's words are long.
  tabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  tab: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  tabOn: {
    backgroundColor: color.surfaceRaised,
  },
  tabName: {
    ...font.small,
    color: color.textMuted,
  },
  tabNameOn: {
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
  group: {
    gap: space.sm,
  },
  heading: {
    ...font.cardTitle,
    color: color.text,
  },
  // Each row has its own room, over and under its line.
  card: {
    gap: 0,
    paddingVertical: space.xs,
  },
  none: {
    ...font.body,
    color: color.textMuted,
  },
  action: {
    alignSelf: "flex-start",
  },
});
