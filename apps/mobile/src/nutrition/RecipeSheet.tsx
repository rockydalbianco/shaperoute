import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { useLanguage } from "../i18n/useLanguage";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { AddFoodSheet, NutritionSheet } from "./AddFoodSheet";
import { CookSteps } from "./CookSteps";
import { DishFigure, dishLookOf, DishPill } from "./DishFigure";
import { type LocalDay, type Weekday, weekdayOf, WEEKDAYS } from "./localDay";
import { MacroRings } from "./MacroRings";
import { mealTitle } from "./MealCard";
import { INGREDIENTS_MAX, recipeVersion } from "./ownRecipes";
import { type Meal, MEALS, type Portion } from "./plan";
import { weekdayName } from "./PlanView";
import { perServing, scaledPortions, SERVINGS } from "./recipeMath";
import { RecipeIngredient } from "./RecipeIngredient";
import type { Recipe, RecipeGroup } from "./recipes";
import { recipeTextIn } from "./recipeTexts";
import {
  addRecipeToDay,
  addRecipeToPlan,
  resetRecipe,
  useNutrition,
  writeRecipe,
} from "./useNutrition";

/** The meal AddFoodSheet.tsx asks for: the one a dish of the group is most
 * often eaten at. The sheet is called «Add an ingredient», not by it. */
const MEAL_OF: { readonly [G in RecipeGroup]: Meal } = {
  breakfast: "breakfast",
  main: "lunch",
  snacks: "snacks",
};

type Props = {
  visible: boolean;
  /** The recipe the sheet shows; it keeps it while it goes down. */
  recipe: Recipe | null;
  /** The phone's day, now: where «Add to diary» writes. */
  today: LocalDay;
  onClose: () => void;
};

/**
 * A recipe of MuW (TASK-489 part L, ADR-0397): its cover in the dish's
 * tint, what a serving holds (MacroRings.tsx), the ingredients for as many
 * servings as the user asks, and how to make it, a step a card, or one at a
 * time on the whole screen (CookSteps.tsx). «Add to
 * diary» and «Add to my plan» ask the meal (and the day of the week) and
 * write the ingredients of one serving, each as a food like any other: the
 * diary and the plan stay what they are, and every gram can be changed
 * there.
 *
 * The recipe can be changed (the user's addition of 2026-11-27): other
 * grams, an ingredient taken out or one added from the app's foods
 * (RecipeIngredient.tsx, AddFoodSheet.tsx). Each change is written at once
 * as the user's version, kept on this phone and marked «Changed by you»;
 * «Back to MuW's recipe» forgets it. The servings alone only say for how
 * many the list is read: they are kept when an ingredient changes.
 */
export function RecipeSheet({ visible, recipe, today, onClose }: Props) {
  return (
    <NutritionSheet visible={visible} onClose={onClose} testID="recipe-sheet">
      {/* Mounted with the sheet: MuW's servings at every opening. */}
      {recipe !== null && (
        <Body key={recipe.id} recipe={recipe} today={today} onClose={onClose} />
      )}
    </NutritionSheet>
  );
}

/** What the two buttons ask before they write. */
type Asking = "diary" | "plan";

function Body({
  recipe,
  today,
  onClose,
}: {
  recipe: Recipe;
  today: LocalDay;
  onClose: () => void;
}) {
  const language = useLanguage();
  const { ownRecipes, ownFoods } = useNutrition();
  const { version, changed } = recipeVersion(recipe, ownRecipes);
  const text = recipeTextIn(recipe, language);
  const look = dishLookOf(recipe.id);
  const [servings, setServings] = useState(version.servings);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [weekday, setWeekday] = useState<Weekday>(weekdayOf(today));
  const [added, setAdded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [cooking, setCooking] = useState(false);

  // A serving is the same whatever the list is read for.
  const numbers = perServing(version.ingredients, version.servings);
  const ingredients = scaledPortions(version.ingredients, version.servings, servings);
  // A label each: they go to a second line whole, never broken.
  const times = [
    t("Preparation: {minutes} min", { minutes: String(recipe.prepMin) }),
    ...(recipe.cookMin > 0
      ? [t("Cooking: {minutes} min", { minutes: String(recipe.cookMin) })]
      : []),
  ];

  /** The list as it is read now, with `next` ingredients, is the user's. */
  function write(next: readonly Portion[]) {
    writeRecipe(recipe.id, { servings, ingredients: next });
  }

  function back() {
    resetRecipe(recipe.id);
    setServings(recipe.servings);
  }

  function ask(what: Asking) {
    setAdded(false);
    setAsking(what);
  }

  function add(meal: Meal) {
    const written =
      asking === "plan"
        ? addRecipeToPlan(weekday, meal, version)
        : addRecipeToDay(today, meal, version);
    setAsking(null);
    setAdded(written);
  }

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[styles.cover, { backgroundColor: color.dish[look.tint] }]}
          testID="recipe-cover"
        >
          <DishFigure figure={look.figure} size={FIGURE} />
          <Text style={styles.name} accessibilityRole="header" testID="recipe-name">
            {text.name}
          </Text>
          <View style={styles.times} testID="recipe-times">
            {times.map((time) => (
              <DishPill key={time}>{time}</DishPill>
            ))}
          </View>
          <Pressable
            style={styles.close}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("Close")}
            testID="recipe-close"
          >
            <Text style={styles.closeMark}>✕</Text>
          </Pressable>
        </View>
        <MacroRings numbers={numbers} />

        <View style={styles.line}>
          <Text style={styles.heading} accessibilityRole="header">
            {t("Servings")}
          </Text>
          <View style={styles.stepper}>
            <Step
              mark="−"
              label={t("Less {field}", { field: t("Servings") })}
              disabled={servings <= SERVINGS.min}
              onPress={() => setServings(servings - 1)}
              testID="recipe-servings-less"
            />
            <Text style={styles.count} testID="recipe-servings">
              {servings}
            </Text>
            <Step
              mark="+"
              label={t("More {field}", { field: t("Servings") })}
              disabled={servings >= SERVINGS.max}
              onPress={() => setServings(servings + 1)}
              testID="recipe-servings-more"
            />
          </View>
        </View>

        <View style={styles.block}>
          <View style={styles.line}>
            <Text style={styles.heading} accessibilityRole="header">
              {t("Ingredients")}
            </Text>
            {changed && (
              <Text style={styles.changed} testID="recipe-changed">
                {t("Changed by you")}
              </Text>
            )}
          </View>
          <Text style={styles.small}>
            {t("Tap an ingredient to change its grams: the numbers follow.")}
          </Text>
          <View style={styles.card}>
            {ingredients.map((portion, index) => (
              <View
                key={`${portion.food.key}-${index}`}
                style={index > 0 && styles.rowBelow}
              >
                <RecipeIngredient
                  portion={portion}
                  index={index}
                  language={language}
                  onGrams={(grams) =>
                    write(
                      ingredients.map((kept, at) =>
                        at === index ? { ...kept, grams } : kept,
                      ),
                    )
                  }
                  onRemove={
                    ingredients.length > 1
                      ? () => write(ingredients.filter((_, at) => at !== index))
                      : undefined
                  }
                />
              </View>
            ))}
          </View>
          {ingredients.length < INGREDIENTS_MAX && (
            <Tap
              style={styles.link}
              onPress={() => setAdding(true)}
              accessibilityRole="button"
              testID="recipe-add-ingredient"
            >
              <Text style={styles.linkText}>{t("Add an ingredient")}</Text>
            </Tap>
          )}
          {changed && (
            <Tap
              style={styles.link}
              onPress={back}
              accessibilityRole="button"
              testID="recipe-back-to-muw"
            >
              <Text style={styles.linkText}>{t("Back to MuW's recipe")}</Text>
            </Tap>
          )}
          <Text style={styles.small}>
            {t("Salt, herbs and spices are in the steps: they are not counted.")}
          </Text>
        </View>

        <View style={styles.block}>
          <Text style={styles.heading} accessibilityRole="header">
            {t("How to make it")}
          </Text>
          {text.steps.map((step, index) => (
            <View
              key={index}
              style={[styles.card, styles.step]}
              testID={`recipe-step-${index}`}
            >
              <Text style={styles.stepNumber}>{index + 1}</Text>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        <Tap
          style={[gymStyles.button, styles.cook]}
          onPress={() => setCooking(true)}
          accessibilityRole="button"
          testID="recipe-cook"
        >
          <Text style={gymStyles.buttonText}>{t("Cook step by step")}</Text>
        </Tap>

        <Text style={styles.small}>
          {t("Check the ingredients if you have an allergy or an intolerance.")}
        </Text>

        {asking === null ? (
          <View style={gymStyles.row}>
            <Tap
              style={gymStyles.button}
              onPress={() => ask("diary")}
              accessibilityRole="button"
              testID="recipe-to-diary"
            >
              <Text style={[gymStyles.buttonText, styles.centred]}>
                {t("Add to diary")}
              </Text>
            </Tap>
            <Tap
              style={gymStyles.button}
              onPress={() => ask("plan")}
              accessibilityRole="button"
              testID="recipe-to-plan"
            >
              <Text style={[gymStyles.buttonText, styles.centred]}>
                {t("Add to my plan")}
              </Text>
            </Tap>
          </View>
        ) : (
          <View style={[styles.card, styles.ask]} testID="recipe-ask">
            {asking === "plan" && (
              <>
                <Text style={styles.heading} accessibilityRole="header">
                  {t("Which day?")}
                </Text>
                <View style={styles.week}>
                  {WEEKDAYS.map((day) => (
                    <Tap
                      key={day}
                      style={[styles.day, day === weekday && styles.dayOn]}
                      onPress={() => setWeekday(day)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: day === weekday }}
                      testID={`recipe-day-${day}`}
                    >
                      <Text style={styles.dayText}>{weekdayName(day)}</Text>
                    </Tap>
                  ))}
                </View>
              </>
            )}
            <Text style={styles.heading} accessibilityRole="header">
              {t("Which meal?")}
            </Text>
            <View style={styles.meals}>
              {MEALS.map((meal) => (
                <Tap
                  key={meal}
                  style={[gymStyles.button, styles.meal]}
                  onPress={() => add(meal)}
                  accessibilityRole="button"
                  testID={`recipe-meal-${meal}`}
                >
                  <Text style={gymStyles.buttonText}>{mealTitle(meal)}</Text>
                </Tap>
              ))}
            </View>
            <Tap
              style={styles.cancel}
              onPress={() => setAsking(null)}
              accessibilityRole="button"
              testID="recipe-ask-cancel"
            >
              <Text style={styles.cancelText}>{t("Cancel")}</Text>
            </Tap>
          </View>
        )}
        {added && (
          <Text
            style={styles.added}
            accessibilityLiveRegion="polite"
            testID="recipe-added"
          >
            {t("Added")}
          </Text>
        )}
        <Text style={styles.small}>
          {t(
            "The ingredients for one serving are added to the meal: you can change the grams.",
          )}
        </Text>
      </ScrollView>
      <AddFoodSheet
        visible={adding}
        meal={MEAL_OF[recipe.group]}
        title={t("Add an ingredient")}
        ownFoods={ownFoods.foods}
        language={language}
        onPortion={(portion) => {
          write([...ingredients, portion]);
          setAdding(false);
        }}
        onRemove={() => setAdding(false)}
        onClose={() => setAdding(false)}
      />
      <CookSteps
        visible={cooking}
        name={text.name}
        steps={text.steps}
        onClose={() => setCooking(false)}
      />
    </>
  );
}

/** «−» or «+» beside a number: a round button a finger finds. */
function Step({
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
      style={styles.stepButton}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      testID={testID}
    >
      {/* Tap lays its own opacity over the button's: the mark dims. */}
      <Text style={[styles.stepMark, disabled && gymStyles.disabled]}>{mark}</Text>
    </Tap>
  );
}

/** The dish on the cover, in points. */
const FIGURE = 96;

const styles = StyleSheet.create({
  cover: {
    alignItems: "center",
    gap: space.md,
    padding: space.xl,
    borderRadius: radius.xl,
  },
  // On a tint only the text's own colour is tried for contrast.
  name: {
    ...font.heading,
    textAlign: "center",
    color: color.text,
  },
  times: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: space.xs,
  },
  // In the cover's corner, over the tint.
  close: {
    position: "absolute",
    top: 0,
    right: 0,
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  closeMark: {
    ...font.body,
    color: color.text,
  },
  scroll: {
    flexShrink: 1,
  },
  // The cover goes up with the rest: fixed, it would take half the sheet.
  content: {
    gap: space.lg,
    paddingBottom: space.lg,
  },
  line: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  block: {
    gap: space.sm,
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
  stepButton: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  stepMark: {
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
  changed: {
    ...font.small,
    color: color.textMuted,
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
  cook: {
    flex: 0,
  },
  step: {
    flexDirection: "row",
    gap: space.md,
    paddingVertical: space.md,
  },
  stepNumber: {
    ...font.heading,
    minWidth: space.lg,
    color: color.textMuted,
  },
  stepText: {
    ...font.body,
    flex: 1,
    color: color.text,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  centred: {
    textAlign: "center",
  },
  ask: {
    gap: space.md,
    paddingVertical: space.lg,
  },
  week: {
    flexDirection: "row",
    gap: space.xs,
  },
  day: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  // The day chosen: a stronger edge, never yellow (that is the route's).
  dayOn: {
    borderWidth: 2,
    borderColor: color.text,
  },
  dayText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
  },
  meals: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  meal: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: "45%",
  },
  cancel: {
    minHeight: MIN_TAP_SIZE,
    alignSelf: "center",
    justifyContent: "center",
  },
  cancelText: {
    ...font.body,
    color: color.textMuted,
  },
  added: {
    ...font.body,
    textAlign: "center",
    color: color.text,
  },
});
