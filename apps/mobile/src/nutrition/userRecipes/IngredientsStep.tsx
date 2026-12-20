import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t } from "../../i18n";
import type { Language } from "../../i18n/languages";
import { keyboardTone } from "../../theme/keyboardTone";
import { color, font, MIN_TAP_SIZE, radius, space } from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { AddFoodSheet } from "../AddFoodSheet";
import type { Food } from "../foods";
import { MacroRings } from "../MacroRings";
import { RecipeIngredient } from "../RecipeIngredient";
import {
  foodOfIngredient,
  hasUncounted,
  ingredientFrom,
  ingredientOf,
  isTextIngredient,
  MY_RECIPE,
  type MyIngredient,
  type MyRecipe,
  myRecipeNumbers,
} from "./myRecipes";

type Props = {
  recipe: MyRecipe;
  /** The user's own foods, as «Nutrition» has them now. */
  ownFoods: readonly Food[];
  language: Language;
  /** The recipe with other ingredients: kept at once. */
  onChange: (recipe: MyRecipe) => void;
};

/**
 * The ingredients of a recipe the user writes (TASK-564 part B, the user's
 * choice 2): each is looked for in the app's foods and given its grams
 * («Add an ingredient», the same search as the diary's, AddFoodSheet.tsx);
 * one the list does not have is typed by hand as a line of text. What a
 * serving holds is counted at once from the foods of the list, and a line
 * typed by hand is not counted: the page says so when there is one.
 */
export function IngredientsStep({ recipe, ownFoods, language, onChange }: Props) {
  const [searching, setSearching] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const room = recipe.ingredients.length < MY_RECIPE.ingredientsMax;
  const line = ingredientFrom({ text });

  function write(ingredients: readonly MyIngredient[]) {
    onChange({ ...recipe, ingredients });
  }

  function without(index: number) {
    write(recipe.ingredients.filter((_, at) => at !== index));
  }

  function addLine() {
    if (line === null) {
      return;
    }
    write([...recipe.ingredients, line]);
    setText("");
    setTyping(false);
  }

  return (
    <View style={styles.step} testID="wizard-ingredients">
      <Text style={styles.small}>
        {t(
          "Search each ingredient in the list and type its grams, for all the servings.",
        )}
      </Text>
      {recipe.ingredients.length > 0 && (
        <View style={styles.card}>
          {recipe.ingredients.map((ingredient, index) => {
            const food = isTextIngredient(ingredient)
              ? null
              : foodOfIngredient(ingredient, ownFoods);
            return (
              <View
                key={index}
                style={index > 0 && styles.rowBelow}
                testID={`wizard-ingredient-${index}`}
              >
                {!isTextIngredient(ingredient) && food !== null ? (
                  <RecipeIngredient
                    portion={{ food, grams: ingredient.grams }}
                    index={index}
                    language={language}
                    onGrams={(grams) =>
                      write(
                        recipe.ingredients.map((kept, at) =>
                          at === index ? { ...ingredient, grams } : kept,
                        ),
                      )
                    }
                    onRemove={() => without(index)}
                  />
                ) : (
                  // A line typed by hand, or a food this phone no longer
                  // has: its words, and nothing to count.
                  <View style={styles.row}>
                    <Text style={styles.name}>
                      {isTextIngredient(ingredient)
                        ? ingredient.text
                        : `${ingredient.ownName ?? ingredient.key} · ${ingredient.grams} g`}
                    </Text>
                    <Tap
                      style={styles.link}
                      onPress={() => without(index)}
                      accessibilityRole="button"
                      testID={`wizard-ingredient-${index}-remove`}
                    >
                      <Text style={styles.linkText}>{t("Remove")}</Text>
                    </Tap>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
      {room && !typing && (
        <>
          <Tap
            style={[gymStyles.button, styles.wide]}
            onPress={() => setSearching(true)}
            accessibilityRole="button"
            testID="wizard-add-ingredient"
          >
            <Text style={gymStyles.buttonText}>{t("Add an ingredient")}</Text>
          </Tap>
          <Tap
            style={styles.link}
            onPress={() => setTyping(true)}
            accessibilityRole="button"
            testID="wizard-type-ingredient"
          >
            <Text style={styles.linkText}>{t("Can't find it? Type it by hand")}</Text>
          </Tap>
        </>
      )}
      {typing && (
        <View style={styles.typing} testID="wizard-ingredient-text">
          <Text style={styles.label}>{t("Ingredient typed by hand")}</Text>
          <TextInput
            style={gymStyles.input}
            value={text}
            onChangeText={setText}
            placeholder={t("E.g. a pinch of salt")}
            placeholderTextColor={color.textFaint}
            keyboardAppearance={keyboardTone}
            maxLength={MY_RECIPE.textMax}
            returnKeyType="done"
            onSubmitEditing={addLine}
            autoFocus
            accessibilityLabel={t("Ingredient typed by hand")}
            testID="wizard-ingredient-text-input"
          />
          <View style={gymStyles.row}>
            <Tap
              style={gymStyles.button}
              onPress={() => {
                setText("");
                setTyping(false);
              }}
              accessibilityRole="button"
              testID="wizard-ingredient-text-cancel"
            >
              <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
            </Tap>
            <Tap
              style={[gymStyles.button, line === null && gymStyles.disabled]}
              onPress={addLine}
              disabled={line === null}
              accessibilityRole="button"
              accessibilityState={{ disabled: line === null }}
              testID="wizard-ingredient-text-add"
            >
              <Text style={gymStyles.buttonText}>{t("Add")}</Text>
            </Tap>
          </View>
        </View>
      )}
      <MacroRings numbers={myRecipeNumbers(recipe, ownFoods)} />
      {hasUncounted(recipe, ownFoods) && (
        <Text style={styles.small} testID="wizard-uncounted">
          {t("Calories count only the ingredients from the list.")}
        </Text>
      )}
      <AddFoodSheet
        visible={searching}
        // The sheet is called by its title, not by a meal.
        meal="lunch"
        title={t("Add an ingredient")}
        ownFoods={ownFoods}
        language={language}
        onPortion={(portion) => {
          const ingredient = ingredientOf(portion.food, portion.grams);
          if (ingredient !== null) {
            write([...recipe.ingredients, ingredient]);
          }
          setSearching(false);
        }}
        onRemove={() => setSearching(false)}
        onClose={() => setSearching(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  step: {
    gap: space.sm,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  label: {
    ...font.small,
    color: color.textMuted,
  },
  card: {
    paddingHorizontal: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  rowBelow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  name: {
    ...font.body,
    flex: 1,
    color: color.text,
  },
  // One button as wide as the step, no taller than a button.
  wide: {
    flex: 0,
  },
  link: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  linkText: {
    ...font.body,
    color: color.text,
    textDecorationLine: "underline",
  },
  typing: {
    gap: space.sm,
  },
});
