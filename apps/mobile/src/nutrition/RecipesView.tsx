import { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../gym/gymStyles";
import { t, tLater, tPlural } from "../i18n";
import { useLanguage } from "../i18n/useLanguage";
import { color, font, radius, space } from "../theme/tokens";
import { Cascade } from "../ui/Cascade";
import { Tap } from "../ui/Tap";
import { DishFigure, dishLookOf, DishPill } from "./DishFigure";
import type { LocalDay } from "./localDay";
import { kcalLabel } from "./MealCard";
import { recipeVersion } from "./ownRecipes";
import { perServing } from "./recipeMath";
import { type Recipe, RECIPE_GROUPS, type RecipeGroup, RECIPES } from "./recipes";
import { RecipeSheet } from "./RecipeSheet";
import { recipeTextIn } from "./recipeTexts";
import { useNutrition } from "./useNutrition";
import { UserRecipesSection } from "./userRecipes/UserRecipesSection";
import { USER_RECIPES_ON } from "./userRecipes/userRecipesOn";

// In English; shown with t() in the app's language.
const GROUPS: { readonly [G in RecipeGroup]: string } = {
  breakfast: tLater("Breakfast"),
  first: tLater("First courses"),
  second: tLater("Main courses"),
  desserts: tLater("Desserts"),
  snacks: tLater("Snacks"),
};

/** Where «Write to MuW» writes (the user's choice of 2026-11-27). */
export const WRITE_TO = "hello@getmuw.app";

/** The link «Write to MuW» opens: the phone's mail app on a new message
 * with its subject written. Nothing is sent by MuW. */
export function writeToMuwUrl(subject: string): string {
  return `mailto:${WRITE_TO}?subject=${encodeURIComponent(subject)}`;
}

/** The recipes of a group as rows of the list: two side by side; when
 * their number is odd the first has a row of its own, wide. */
export function recipeRows<T>(recipes: readonly T[]): readonly (readonly T[])[] {
  const rows: T[][] = [];
  let at = 0;
  if (recipes.length % 2 === 1) {
    rows.push([recipes[0]]);
    at = 1;
  }
  for (; at < recipes.length; at += 2) {
    rows.push([recipes[at], recipes[at + 1]]);
  }
  return rows;
}

/** The groups that have a recipe, in the list's order, each with its rows
 * and the place of its first card among all the cards. */
function groupsOf(recipes: readonly Recipe[]) {
  let first = 0;
  return RECIPE_GROUPS.flatMap((group) => {
    const mine = recipes.filter((recipe) => recipe.group === group);
    if (mine.length === 0) {
      return [];
    }
    const from = first;
    first += mine.length;
    return [{ group, rows: recipeRows(mine), from, list: mine }];
  });
}

type Props = {
  /** The phone's day, now: where a recipe's «Add to diary» writes. */
  today: LocalDay;
};

/**
 * «Recipes» (TASK-489 part L, ADR-0397): the home dishes MuW wrote, as
 * cards in three groups, each in its dish's tint with its figure, the
 * calories estimated for a serving in large (counted by the app from the
 * table, on the user's version when they changed it), and how many it
 * serves and how long it takes as two small labels. A card opens the
 * recipe (RecipeSheet.tsx).
 *
 * Under the list it says who wrote them, and two lines ask chefs, and who
 * runs a supermarket or an online grocery shop, to write: one button opens
 * the phone's mail app. Nothing is promised and nothing leaves the phone
 * unless the user sends that mail.
 */
export function RecipesView({ today }: Props) {
  const language = useLanguage();
  const { ownRecipes } = useNutrition();
  const [open, setOpen] = useState<Recipe | null>(null);
  // The sheet keeps the recipe it was opened on while it goes down.
  const [shown, setShown] = useState<Recipe | null>(null);

  function show(recipe: Recipe) {
    setShown(recipe);
    setOpen(recipe);
  }

  return (
    <View style={styles.view} testID="nutrition-recipes">
      {groupsOf(RECIPES).map(({ group, rows, from, list }) => (
        <View key={group} style={styles.group} testID={`recipes-${group}`}>
          <Text style={styles.heading} accessibilityRole="header">
            {t(GROUPS[group])}
          </Text>
          {rows.map((row) => (
            <View key={row[0].id} style={styles.row}>
              {row.map((recipe) => {
                const wide = row.length === 1;
                const look = dishLookOf(recipe.id);
                const { version } = recipeVersion(recipe, ownRecipes);
                const numbers = perServing(version.ingredients, version.servings);
                const name = recipeTextIn(recipe, language).name;
                const serves = tPlural(
                  version.servings,
                  "1 serving",
                  "{count} servings",
                );
                const takes = t("{minutes} min", {
                  minutes: String(recipe.prepMin + recipe.cookMin),
                });
                const kcal =
                  numbers === null
                    ? "—"
                    : t("{kcal} kcal per serving (est.)", {
                        kcal: String(numbers.kcal),
                      });
                return (
                  <Cascade
                    key={recipe.id}
                    index={from + list.indexOf(recipe)}
                    style={styles.cell}
                  >
                    <Tap
                      style={[
                        styles.card,
                        wide && styles.wide,
                        { backgroundColor: color.dish[look.tint] },
                      ]}
                      onPress={() => show(recipe)}
                      accessibilityRole="button"
                      accessibilityLabel={`${name}, ${serves} · ${takes}, ${kcal}`}
                      testID={`recipe-${recipe.id}`}
                    >
                      <DishFigure
                        figure={look.figure}
                        size={wide ? FIGURE_WIDE : FIGURE}
                      />
                      <View style={[styles.words, wide && styles.wordsWide]}>
                        <Text style={styles.name} numberOfLines={3}>
                          {name}
                        </Text>
                        <View>
                          <Text style={styles.kcal}>
                            {numbers === null ? "—" : kcalLabel(numbers.kcal)}
                          </Text>
                          <Text style={styles.onCard}>{t("Per serving (est.)")}</Text>
                        </View>
                        <View style={styles.pills}>
                          <DishPill>{serves}</DishPill>
                          <DishPill>{takes}</DishPill>
                        </View>
                      </View>
                    </Tap>
                  </Cascade>
                );
              })}
            </View>
          ))}
        </View>
      ))}

      {USER_RECIPES_ON && <UserRecipesSection />}

      <View style={styles.foot}>
        <Text style={styles.small}>
          {t("Home recipes written by MuW, not by a chef.")}
        </Text>
        <Text style={styles.text}>
          {t("Are you a chef? Write to us to work together.")}
        </Text>
        <Text style={styles.text}>
          {t(
            "Do you run a supermarket or an online grocery shop? We're looking for a partner: write to us.",
          )}
        </Text>
        <Tap
          style={[gymStyles.button, styles.write]}
          onPress={() => {
            // A phone with no mail app set up opens nothing: there is
            // nothing to say about it here.
            void Linking.openURL(writeToMuwUrl(t("Working with MuW"))).catch(() => {});
          }}
          accessibilityRole="link"
          testID="recipes-write"
        >
          <Text style={gymStyles.buttonText}>{t("Write to MuW")}</Text>
        </Tap>
      </View>

      <RecipeSheet
        visible={open !== null}
        recipe={open ?? shown}
        today={today}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

/** The dish on a card, and on the wide one, in points. */
const FIGURE = 56;
const FIGURE_WIDE = 88;

const styles = StyleSheet.create({
  view: {
    gap: space.xl,
  },
  group: {
    gap: space.md,
  },
  heading: {
    ...font.heading,
    color: color.text,
  },
  row: {
    flexDirection: "row",
    gap: space.md,
  },
  // Shares the row's width with its neighbour.
  cell: {
    flex: 1,
  },
  // Fills its cell's height, so two cards side by side end level. Not
  // `flex: 1`: in the cell (a column) that starts the card from no height
  // at all, and the card shrank to its padding with the figure and the
  // words spilling out under the next row (fixed 2026-12-04).
  card: {
    flexGrow: 1,
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.xl,
  },
  wide: {
    flexDirection: "row",
    alignItems: "center",
  },
  words: {
    gap: space.sm,
  },
  wordsWide: {
    flex: 1,
  },
  // On a tint only the text's own colour is tried for contrast.
  name: {
    ...font.cardTitle,
    color: color.text,
  },
  // The number people look for on a card.
  kcal: {
    ...font.heading,
    color: color.text,
  },
  onCard: {
    ...font.small,
    color: color.text,
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  foot: {
    gap: space.sm,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  text: {
    ...font.body,
    color: color.text,
  },
  write: {
    flex: 0,
    alignSelf: "flex-start",
  },
});
