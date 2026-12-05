import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t } from "../../i18n";
import { color, font, MIN_TAP_SIZE, radius, space } from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import type { Food } from "../foods";
import { useNutrition } from "../useNutrition";
import { isDraft, type MyRecipe, myRecipeNumbers } from "./myRecipes";
import { recipePhotoUri } from "./myRecipesStore";
import { groupName, RecipeWizard } from "./RecipeWizard";
import { removeMyRecipe, useMyRecipes } from "./useMyRecipes";
import { USER_RECIPES_ON } from "./userRecipesOn";

/** What the guide is open on: a recipe of the list, or a new one. */
type Writing = { id: string | null };

/**
 * «My recipes» (TASK-564 part B, ADR-0442): the recipes the user wrote,
 * kept on this phone, the last started first. A touch opens the guide on
 * a recipe to go on writing it (RecipeWizard.tsx); one still missing
 * something is marked «Draft». «Delete recipe» asks once, then the recipe
 * and its photos leave the phone. With none, the list says so and offers
 * to write the first.
 *
 * Off with the rest of the users' recipes (userRecipesOn.ts): it draws
 * nothing, and no page shows it before part C1.
 */
export function MyRecipesList() {
  if (!USER_RECIPES_ON) {
    return null;
  }
  return <List />;
}

function List() {
  const recipes = useMyRecipes();
  const { ownFoods } = useNutrition();
  const [writing, setWriting] = useState<Writing | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  // The last started first.
  const shown = [...recipes].reverse();

  return (
    <View style={styles.list} testID="my-recipes">
      <Text style={styles.title} accessibilityRole="header">
        {t("My recipes")}
      </Text>
      {shown.length === 0 && (
        <Text style={styles.muted} testID="my-recipes-none">
          {t("No recipes of yours yet. Write the first one.")}
        </Text>
      )}
      {shown.map((recipe) => (
        <Row
          key={recipe.id}
          recipe={recipe}
          ownFoods={ownFoods.foods}
          deleting={deleting === recipe.id}
          onOpen={() => setWriting({ id: recipe.id })}
          onAskDelete={() => setDeleting(recipe.id)}
          onKeep={() => setDeleting(null)}
          onDelete={() => {
            removeMyRecipe(recipe.id);
            setDeleting(null);
          }}
        />
      ))}
      <Tap
        style={[gymStyles.button, gymStyles.primary, styles.wide]}
        onPress={() => setWriting({ id: null })}
        accessibilityRole="button"
        testID="my-recipes-write"
      >
        <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
          {t("Write your recipe")}
        </Text>
      </Tap>
      <RecipeWizard
        visible={writing !== null}
        recipeId={writing?.id ?? null}
        onClose={() => setWriting(null)}
      />
    </View>
  );
}

function Row({
  recipe,
  ownFoods,
  deleting,
  onOpen,
  onAskDelete,
  onKeep,
  onDelete,
}: {
  recipe: MyRecipe;
  ownFoods: readonly Food[];
  deleting: boolean;
  onOpen: () => void;
  onAskDelete: () => void;
  onKeep: () => void;
  onDelete: () => void;
}) {
  const cover = recipe.photos.length > 0 ? recipePhotoUri(recipe.photos[0]) : null;
  const numbers = myRecipeNumbers(recipe, ownFoods);
  const name = recipe.name.trim() === "" ? t("Untitled recipe") : recipe.name.trim();
  // What stands under the name, each on its own when it is there.
  const under = [
    ...(isDraft(recipe) ? [t("Draft")] : []),
    ...(recipe.group === null ? [] : [groupName(recipe.group)]),
    ...(numbers === null
      ? []
      : [t("{kcal} kcal per serving (est.)", { kcal: String(numbers.kcal) })]),
  ];
  return (
    <View style={styles.card} testID={`my-recipe-${recipe.id}`}>
      <Tap
        style={styles.open}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={[name, ...under].join(", ")}
        testID={`my-recipe-${recipe.id}-open`}
      >
        {cover !== null && (
          <Image
            style={styles.cover}
            source={{ uri: cover }}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        )}
        <View style={styles.texts}>
          <Text style={styles.name} numberOfLines={2}>
            {name}
          </Text>
          {under.length > 0 && (
            <Text style={styles.muted} testID={`my-recipe-${recipe.id}-under`}>
              {under.join(" · ")}
            </Text>
          )}
        </View>
      </Tap>
      {deleting ? (
        <View style={styles.ask} testID={`my-recipe-${recipe.id}-ask`}>
          <Text style={styles.text}>
            {t("Delete this recipe? It is removed from this phone, with its photos.")}
          </Text>
          <View style={gymStyles.row}>
            <Tap
              style={gymStyles.button}
              onPress={onKeep}
              accessibilityRole="button"
              testID={`my-recipe-${recipe.id}-keep`}
            >
              <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
            </Tap>
            <Tap
              style={gymStyles.button}
              onPress={onDelete}
              accessibilityRole="button"
              testID={`my-recipe-${recipe.id}-delete-yes`}
            >
              <Text style={[gymStyles.buttonText, gymStyles.danger]}>
                {t("Delete")}
              </Text>
            </Tap>
          </View>
        </View>
      ) : (
        <Tap
          style={styles.link}
          onPress={onAskDelete}
          accessibilityRole="button"
          testID={`my-recipe-${recipe.id}-delete`}
        >
          <Text style={styles.linkText}>{t("Delete recipe")}</Text>
        </Tap>
      )}
    </View>
  );
}

/** The side of a recipe's cover in the list, in points. */
const COVER = 56;

const styles = StyleSheet.create({
  list: {
    gap: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  text: {
    ...font.body,
    color: color.text,
  },
  muted: {
    ...font.small,
    color: color.textMuted,
  },
  card: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  open: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  cover: {
    width: COVER,
    height: COVER,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  texts: {
    flex: 1,
  },
  name: {
    ...font.cardTitle,
    color: color.text,
  },
  ask: {
    gap: space.sm,
    paddingVertical: space.sm,
  },
  // One button as wide as the list, no taller than a button.
  wide: {
    flex: 0,
  },
  link: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  linkText: {
    ...font.small,
    color: color.textMuted,
    textDecorationLine: "underline",
  },
});
