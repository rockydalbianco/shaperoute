import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t, tLater } from "../../i18n";
import { useLanguage } from "../../i18n/useLanguage";
import { keyboardTone } from "../../theme/keyboardTone";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { CloseButton } from "../../ui/CloseButton";
import { Tap } from "../../ui/Tap";
import { NutritionSheet } from "../AddFoodSheet";
import { SERVINGS } from "../recipeMath";
import { useNutrition } from "../useNutrition";
import { IngredientsStep } from "./IngredientsStep";
import {
  missingOf,
  MY_RECIPE,
  MY_RECIPE_GROUPS,
  type MyRecipe,
  type MyRecipeGroup,
  type RequiredField,
  tidied,
} from "./myRecipes";
import { PhotosStep } from "./PhotosStep";
import { StepsStep } from "./StepsStep";
import { myRecipe, startMyRecipe, writeMyRecipe } from "./useMyRecipes";
import { USER_RECIPES_ON } from "./userRecipesOn";

// In English; shown with t() in the app's language.
const GROUP_NAME: { readonly [G in MyRecipeGroup]: string } = {
  breakfast: tLater("Breakfast"),
  first: tLater("First courses"),
  second: tLater("Main courses"),
  desserts: tLater("Desserts"),
  snacks: tLater("Snacks"),
};

/** The name of a group of recipes, in the app's language. */
export function groupName(group: MyRecipeGroup): string {
  return t(GROUP_NAME[group]);
}

/** The guided steps, in the order they are walked. */
const STEPS = ["dish", "photos", "ingredients", "steps"] as const;

type StepName = (typeof STEPS)[number];

const STEP_TITLE: { readonly [S in StepName]: string } = {
  dish: tLater("The dish"),
  photos: tLater("Photos"),
  ingredients: tLater("Ingredients"),
  steps: tLater("How to make it"),
};

/** What to do for a field still missing, and the step it is written in. */
const MISSING: { readonly [R in RequiredField]: { text: string; step: StepName } } = {
  name: { text: tLater("Write the name."), step: "dish" },
  group: { text: tLater("Choose the category."), step: "dish" },
  ingredient: { text: tLater("Add at least one ingredient."), step: "ingredients" },
  step: { text: tLater("Write at least one step."), step: "steps" },
};

type Props = {
  visible: boolean;
  /** The recipe to go on writing; null starts a new one. */
  recipeId: string | null;
  onClose: () => void;
  /** The guide is gone from the screen: what follows it may open (the
   * publishing, from the Feed's «+», part C2). */
  onGone?: () => void;
};

/**
 * The guided writing of a recipe of the user's (TASK-564 part B, ADR-0442,
 * the user's choices 2 and 3): four steps, one thing at a time — the dish
 * (name, category, servings, times), its photos, the ingredients, how to
 * make it. Everything typed is kept on this phone at once
 * (useMyRecipes.ts), with no account and no network: closing half way
 * leaves a draft among «My recipes». «Save», at the last step, closes the
 * guide only for a recipe that has its name, its category, an ingredient
 * and a step, and says what is missing otherwise.
 *
 * Off with the rest of the users' recipes (userRecipesOn.ts).
 */
export function RecipeWizard({ visible, recipeId, onClose, onGone }: Props) {
  if (!USER_RECIPES_ON) {
    return null;
  }
  return (
    <NutritionSheet
      visible={visible}
      onClose={onClose}
      onGone={onGone}
      testID="recipe-wizard"
    >
      {/* Mounted with the sheet: the recipe as it is at every opening. */}
      <Body key={recipeId ?? "new"} recipeId={recipeId} onClose={onClose} />
    </NutritionSheet>
  );
}

function Body({ recipeId, onClose }: { recipeId: string | null; onClose: () => void }) {
  const language = useLanguage();
  const { ownFoods } = useNutrition();
  const [recipe, setRecipe] = useState<MyRecipe>(
    () => (recipeId === null ? null : myRecipe(recipeId)) ?? startMyRecipe(language),
  );
  const [at, setAt] = useState(0);
  /** «Save» was touched with something missing: the list stays in sight. */
  const [asked, setAsked] = useState(false);
  const [failed, setFailed] = useState(false);
  const step = STEPS[at];
  const last = at === STEPS.length - 1;
  const missing = asked ? missingOf(recipe) : [];

  function change(next: MyRecipe) {
    setRecipe(next);
    setFailed(!writeMyRecipe(next));
  }

  function save() {
    if (missingOf(recipe).length > 0) {
      setAsked(true);
      return;
    }
    const done = tidied(recipe);
    setRecipe(done);
    if (writeMyRecipe(done)) {
      onClose();
    } else {
      setFailed(true);
    }
  }

  return (
    <View style={styles.guide}>
      <View style={styles.head}>
        <View style={styles.titles}>
          <Text style={styles.small} testID="wizard-count">
            {`${t("Your recipe")} · ${t("Step {step} of {steps}", {
              step: String(at + 1),
              steps: String(STEPS.length),
            })}`}
          </Text>
          <Text style={styles.title} accessibilityRole="header" testID="wizard-title">
            {t(STEP_TITLE[step])}
          </Text>
        </View>
        <CloseButton onPress={onClose} testID="wizard-close" />
      </View>
      <Text style={styles.small}>{t("Saved on this phone as you write.")}</Text>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {step === "dish" && <DishStep recipe={recipe} onChange={change} />}
        {step === "photos" && <PhotosStep recipe={recipe} onChange={change} />}
        {step === "ingredients" && (
          <IngredientsStep
            recipe={recipe}
            ownFoods={ownFoods.foods}
            language={language}
            onChange={change}
          />
        )}
        {step === "steps" && <StepsStep recipe={recipe} onChange={change} />}
        {last && missing.length > 0 && (
          <View
            style={styles.missing}
            accessibilityRole="alert"
            testID="wizard-missing"
          >
            <Text style={styles.missingTitle}>{t("Before you save:")}</Text>
            {missing.map((field) => (
              <Tap
                key={field}
                style={styles.link}
                onPress={() => setAt(STEPS.indexOf(MISSING[field].step))}
                accessibilityRole="button"
                testID={`wizard-missing-${field}`}
              >
                <Text style={styles.linkText}>{t(MISSING[field].text)}</Text>
              </Tap>
            ))}
          </View>
        )}
        {failed && (
          <Text
            style={styles.problem}
            accessibilityRole="alert"
            testID="wizard-not-kept"
          >
            {t("This recipe could not be kept on the phone. Try again.")}
          </Text>
        )}
      </ScrollView>
      <View style={gymStyles.row}>
        {at > 0 && (
          <Tap
            style={gymStyles.button}
            onPress={() => setAt(at - 1)}
            accessibilityRole="button"
            testID="wizard-back"
          >
            <Text style={gymStyles.buttonText}>{t("Back")}</Text>
          </Tap>
        )}
        <Tap
          style={[gymStyles.button, gymStyles.primary]}
          onPress={last ? save : () => setAt(at + 1)}
          accessibilityRole="button"
          testID={last ? "wizard-save" : "wizard-next"}
        >
          <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
            {last ? t("Save") : t("Next@@step")}
          </Text>
        </Tap>
      </View>
    </View>
  );
}

/** The minutes a field of digits says: none for an empty one. */
function minutesTyped(text: string): number | null {
  const digits = text.replace(/\D/g, "");
  return digits === "" ? null : Math.min(MY_RECIPE.minutesMax, Number(digits));
}

/** The first step: what the dish is called, its category, for how many it
 * is and, for who wants to say it, how long it takes. */
function DishStep({
  recipe,
  onChange,
}: {
  recipe: MyRecipe;
  onChange: (recipe: MyRecipe) => void;
}) {
  const prep = t("Preparation, in minutes (optional)");
  const cook = t("Cooking, in minutes (optional)");
  return (
    <View style={styles.step} testID="wizard-dish">
      <Text style={styles.label}>{t("Name")}</Text>
      <TextInput
        style={gymStyles.input}
        value={recipe.name}
        onChangeText={(name) => onChange({ ...recipe, name })}
        placeholder={t("E.g. Grandma's lasagne")}
        placeholderTextColor={color.textFaint}
        keyboardAppearance={keyboardTone}
        maxLength={MY_RECIPE.nameMax}
        returnKeyType="done"
        accessibilityLabel={t("Name")}
        testID="wizard-name"
      />
      <Text style={styles.label}>{t("Category")}</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {MY_RECIPE_GROUPS.map((group) => {
          const on = recipe.group === group;
          return (
            <Tap
              key={group}
              style={[gymStyles.chip, on && styles.chipOn]}
              onPress={() => onChange({ ...recipe, group })}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              testID={`wizard-group-${group}`}
            >
              <Text style={gymStyles.chipText}>{groupName(group)}</Text>
            </Tap>
          );
        })}
      </View>
      <View style={styles.line}>
        <Text style={styles.heading}>{t("Servings")}</Text>
        <View style={styles.stepper}>
          <Round
            mark="−"
            label={t("Less {field}", { field: t("Servings") })}
            disabled={recipe.servings <= SERVINGS.min}
            onPress={() => onChange({ ...recipe, servings: recipe.servings - 1 })}
            testID="wizard-servings-less"
          />
          <Text style={styles.count} testID="wizard-servings">
            {recipe.servings}
          </Text>
          <Round
            mark="+"
            label={t("More {field}", { field: t("Servings") })}
            disabled={recipe.servings >= SERVINGS.max}
            onPress={() => onChange({ ...recipe, servings: recipe.servings + 1 })}
            testID="wizard-servings-more"
          />
        </View>
      </View>
      <Text style={styles.label}>{prep}</Text>
      <TextInput
        style={gymStyles.input}
        value={recipe.prepMin === null ? "" : String(recipe.prepMin)}
        onChangeText={(text) => onChange({ ...recipe, prepMin: minutesTyped(text) })}
        keyboardType="number-pad"
        keyboardAppearance={keyboardTone}
        maxLength={String(MY_RECIPE.minutesMax).length}
        returnKeyType="done"
        accessibilityLabel={prep}
        testID="wizard-prep"
      />
      <Text style={styles.label}>{cook}</Text>
      <TextInput
        style={gymStyles.input}
        value={recipe.cookMin === null ? "" : String(recipe.cookMin)}
        onChangeText={(text) => onChange({ ...recipe, cookMin: minutesTyped(text) })}
        keyboardType="number-pad"
        keyboardAppearance={keyboardTone}
        maxLength={String(MY_RECIPE.minutesMax).length}
        returnKeyType="done"
        accessibilityLabel={cook}
        testID="wizard-cook"
      />
    </View>
  );
}

/** «−» or «+» beside the servings: a round button a finger finds. */
function Round({
  mark,
  label,
  disabled,
  onPress,
  testID,
}: {
  mark: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Tap
      style={styles.round}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      testID={testID}
    >
      {/* Tap lays its own opacity over the button's: the mark dims. */}
      <Text style={[styles.roundMark, disabled && gymStyles.disabled]}>{mark}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  guide: {
    flexShrink: 1,
    gap: space.md,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  titles: {
    flexShrink: 1,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  scroll: {
    flexShrink: 1,
  },
  content: {
    gap: space.md,
    paddingBottom: space.sm,
  },
  step: {
    gap: space.sm,
  },
  label: {
    ...font.small,
    color: color.textMuted,
    marginTop: space.xs,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  // The category chosen: a stronger edge, never yellow (that is the
  // route's, and the button that goes on).
  chipOn: {
    borderWidth: 2,
    borderColor: color.text,
  },
  line: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    marginTop: space.xs,
  },
  heading: {
    ...font.cardTitle,
    color: color.text,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  round: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  roundMark: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.medium,
  },
  count: {
    ...font.heading,
    minWidth: space.xl,
    textAlign: "center",
    color: color.text,
  },
  missing: {
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.error,
  },
  missingTitle: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    color: color.text,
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
  problem: {
    ...font.small,
    color: color.error,
  },
});
