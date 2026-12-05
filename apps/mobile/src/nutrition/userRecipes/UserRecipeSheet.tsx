import type { CommunityRecipe, DrawingPhoto } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";

import { drawingPhotoSource, fetchDrawing } from "../../api/drawings";
import { gymStyles } from "../../gym/gymStyles";
import { t } from "../../i18n";
import { useLanguage } from "../../i18n/useLanguage";
import { DrawingComments } from "../../social/DrawingComments";
import { DrawingReactions } from "../../social/DrawingReactions";
import { ReportMenu } from "../../social/ReportMenu";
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
import { CookSteps } from "../CookSteps";
import { DishPill } from "../DishFigure";
import { foodNameIn } from "../foodNames";
import { localDayOf, type Weekday, weekdayOf, WEEKDAYS } from "../localDay";
import { MacroRings } from "../MacroRings";
import { mealTitle } from "../MealCard";
import { type Meal, MEALS } from "../plan";
import { weekdayName } from "../PlanView";
import { SERVINGS } from "../recipeMath";
import { addRecipeToDay, addRecipeToPlan } from "../useNutrition";
import {
  postedHasUncounted,
  postedNumbers,
  postedPortions,
  shownIngredients,
} from "./postedRecipe";
import { opened, type RecipeDoor } from "./publishRecipe";
import { saveRecipe, unsaveRecipe, useSavedRecipes } from "./savedRecipes";
import { USER_RECIPES_ON } from "./userRecipesOn";

type Props = {
  visible: boolean;
  /** The recipe the sheet shows; it keeps it while it goes down. A post
   * of the Feed or of a chat gives the same: `{id, published_at, author,
   * recipe, photos}`. */
  recipe: CommunityRecipe | null;
  /** A copy saved on this phone: it has no photos of its own, and the
   * sheet asks MuW whether the recipe is still there. */
  copy?: boolean;
  onClose: () => void;
  /** The reader blocked the author: the page that listed it forgets it. */
  onBlocked?: () => void;
  /** The tests give their own. */
  door?: RecipeDoor;
};

/**
 * A recipe a member published (TASK-564 part C1, ADR-0442, the user's
 * choice 4): its photos, who wrote it, what a serving holds, counted by
 * this phone from its table on the list's ingredients only, the
 * ingredients with the foods' names in the reader's language, the steps,
 * «Cook step by step», «Add to diary» and «Add to my plan» for the list's
 * ingredients, «Save» a copy on the phone, the reactions and comments of
 * its post, and «Report» and «Block» on somebody else's. Every page says
 * «Written by a user, not checked by MuW.».
 *
 * It reads the phone's day and the account by itself, and knows by itself
 * whether the recipe is the reader's own: then no «Save», no «Report».
 *
 * Off with the rest of the users' recipes (userRecipesOn.ts).
 */
export function UserRecipeSheet({
  visible,
  recipe,
  copy = false,
  onClose,
  onBlocked,
  door,
}: Props) {
  if (!USER_RECIPES_ON) {
    return null;
  }
  return (
    <NutritionSheet visible={visible} onClose={onClose} testID="user-recipe-sheet">
      {recipe !== null && (
        <Body
          key={recipe.id}
          posted={recipe}
          copy={copy}
          door={door ?? NO_DOOR}
          onClose={onClose}
          onBlocked={onBlocked}
        />
      )}
    </NutritionSheet>
  );
}

const NO_DOOR: RecipeDoor = {};

/** What the two buttons ask before they write. */
type Asking = "diary" | "plan";

/** What MuW says of a copy's recipe now. */
type Live =
  | { kind: "unknown" }
  | { kind: "there"; photos: readonly DrawingPhoto[] }
  | { kind: "gone" };

function Body({
  posted,
  copy,
  door,
  onClose,
  onBlocked,
}: {
  posted: CommunityRecipe;
  copy: boolean;
  door: RecipeDoor;
  onClose: () => void;
  onBlocked?: () => void;
}) {
  const language = useLanguage();
  const { recipe, author } = posted;
  const open = opened(door);
  const mine = open !== null && open.session.user.public_id === author.public_id;
  const saved = useSavedRecipes().some((one) => one.id === posted.id);
  const today = localDayOf(new Date());
  const [servings, setServings] = useState(recipe.servings);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [weekday, setWeekday] = useState<Weekday>(weekdayOf(today));
  const [added, setAdded] = useState(false);
  const [cooking, setCooking] = useState(false);
  const [notKept, setNotKept] = useState(false);
  const [live, setLive] = useState<Live>({ kind: "unknown" });

  const baseUrl = open?.baseUrl ?? null;
  const token = open?.session.token ?? null;
  const { fetchFn, key } = door;
  useEffect(() => {
    if (!copy || baseUrl === null || token === null) {
      return;
    }
    let asked = true;
    void fetchDrawing(baseUrl, token, posted.id, { fetchFn, key }).then((outcome) => {
      if (!asked) {
        return;
      }
      if (outcome.kind === "ok") {
        setLive({ kind: "there", photos: outcome.value.photos ?? [] });
      } else if (outcome.kind === "api_error" && outcome.code === "http_error") {
        // Removed by its author, hidden, or of someone a block keeps apart.
        setLive({ kind: "gone" });
      }
    });
    return () => {
      asked = false;
    };
  }, [baseUrl, copy, fetchFn, key, posted.id, token]);

  const gone = copy && live.kind === "gone";
  const photos = copy ? (live.kind === "there" ? live.photos : []) : posted.photos;
  // Its post is there to react to and to comment: not for a copy until
  // MuW says so.
  const post = !copy || live.kind === "there";
  const numbers = postedNumbers(recipe);
  const portions = postedPortions(recipe);
  const ingredients = shownIngredients(recipe, servings);
  const version = { servings: recipe.servings, ingredients: portions };
  const most = Math.max(SERVINGS.max, recipe.servings);
  // A label each: they go to a second line whole, never broken.
  const times = [
    ...(recipe.prep_min == null
      ? []
      : [t("Preparation: {minutes} min", { minutes: String(recipe.prep_min) })]),
    ...(recipe.cook_min == null || recipe.cook_min === 0
      ? []
      : [t("Cooking: {minutes} min", { minutes: String(recipe.cook_min) })]),
  ];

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

  function toggleSaved() {
    setNotKept(!(saved ? unsaveRecipe(posted.id) : saveRecipe(posted)));
  }

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.top}>
          <View style={styles.titles}>
            <Text
              style={styles.name}
              accessibilityRole="header"
              testID="user-recipe-name"
            >
              {recipe.name}
            </Text>
            <Text style={styles.small} testID="user-recipe-author">
              {t("Recipe by {name}", { name: author.username })}
            </Text>
          </View>
          {!mine && open !== null && post && (
            <ReportMenu
              apiUrl={open.baseUrl}
              token={open.session.token}
              target={{ kind: "drawing", id: posted.id }}
              person={author}
              onBlocked={() => {
                onBlocked?.();
                onClose();
              }}
              onSessionEnded={() => undefined}
              fetchFn={door.fetchFn}
              apiKey={door.key}
            />
          )}
          <CloseButton onPress={onClose} testID="user-recipe-close" />
        </View>
        <Text style={styles.small} testID="user-recipe-unchecked">
          {t("Written by a user, not checked by MuW.")}
        </Text>
        {gone && (
          <Text style={styles.text} testID="user-recipe-gone">
            {t(
              "This recipe is no longer on MuW. This is the copy saved on your phone.",
            )}
          </Text>
        )}

        {photos.length > 0 && open !== null && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.photos}
            testID="user-recipe-photos"
          >
            {photos.map((photo) => (
              <Image
                key={photo.n}
                style={styles.photo}
                source={drawingPhotoSource(
                  open.baseUrl,
                  open.session.token,
                  photo,
                  door.key,
                )}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
                accessibilityLabel={t("Photo")}
                testID={`user-recipe-photo-${photo.n}`}
              />
            ))}
          </ScrollView>
        )}
        {times.length > 0 && (
          <View style={styles.times} testID="user-recipe-times">
            {times.map((time) => (
              <DishPill key={time}>{time}</DishPill>
            ))}
          </View>
        )}

        <MacroRings numbers={numbers} />
        {postedHasUncounted(recipe) && (
          <Text style={styles.small} testID="user-recipe-uncounted">
            {t("Calories count only the ingredients from the list.")}
          </Text>
        )}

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
              testID="user-recipe-servings-less"
            />
            <Text style={styles.count} testID="user-recipe-servings">
              {servings}
            </Text>
            <Step
              mark="+"
              label={t("More {field}", { field: t("Servings") })}
              disabled={servings >= most}
              onPress={() => setServings(servings + 1)}
              testID="user-recipe-servings-more"
            />
          </View>
        </View>

        <View style={styles.block}>
          <Text style={styles.heading} accessibilityRole="header">
            {t("Ingredients")}
          </Text>
          <View style={styles.card}>
            {ingredients.map((ingredient, index) => (
              <View
                key={index}
                style={[styles.ingredient, index > 0 && styles.rowBelow]}
                testID={`user-recipe-ingredient-${index}`}
              >
                {ingredient.kind === "food" ? (
                  <>
                    <Text style={[styles.text, styles.grow]}>
                      {foodNameIn(ingredient.portion.food, language)}
                    </Text>
                    <Text style={styles.grams}>{`${ingredient.portion.grams} g`}</Text>
                  </>
                ) : (
                  <Text style={[styles.text, styles.grow]}>{ingredient.text}</Text>
                )}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.block}>
          <Text style={styles.heading} accessibilityRole="header">
            {t("How to make it")}
          </Text>
          {recipe.steps.map((step, index) => (
            <View
              key={index}
              style={[styles.card, styles.step]}
              testID={`user-recipe-step-${index}`}
            >
              <Text style={styles.stepNumber}>{index + 1}</Text>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        <Tap
          style={[gymStyles.button, styles.wide]}
          onPress={() => setCooking(true)}
          accessibilityRole="button"
          testID="user-recipe-cook"
        >
          <Text style={gymStyles.buttonText}>{t("Cook step by step")}</Text>
        </Tap>

        <Text style={styles.small}>
          {t("Check the ingredients if you have an allergy or an intolerance.")}
        </Text>

        {/* Nothing of the list: nothing to write in the diary or the plan. */}
        {portions.length > 0 &&
          (asking === null ? (
            <View style={gymStyles.row}>
              <Tap
                style={gymStyles.button}
                onPress={() => ask("diary")}
                accessibilityRole="button"
                testID="user-recipe-to-diary"
              >
                <Text style={[gymStyles.buttonText, styles.centred]}>
                  {t("Add to diary")}
                </Text>
              </Tap>
              <Tap
                style={gymStyles.button}
                onPress={() => ask("plan")}
                accessibilityRole="button"
                testID="user-recipe-to-plan"
              >
                <Text style={[gymStyles.buttonText, styles.centred]}>
                  {t("Add to my plan")}
                </Text>
              </Tap>
            </View>
          ) : (
            <View style={[styles.card, styles.ask]} testID="user-recipe-ask">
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
                        testID={`user-recipe-day-${day}`}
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
                    testID={`user-recipe-meal-${meal}`}
                  >
                    <Text style={gymStyles.buttonText}>{mealTitle(meal)}</Text>
                  </Tap>
                ))}
              </View>
              <Tap
                style={styles.cancel}
                onPress={() => setAsking(null)}
                accessibilityRole="button"
                testID="user-recipe-ask-cancel"
              >
                <Text style={styles.cancelText}>{t("Cancel")}</Text>
              </Tap>
            </View>
          ))}
        {added && (
          <Text
            style={styles.added}
            accessibilityLiveRegion="polite"
            testID="user-recipe-added"
          >
            {t("Added")}
          </Text>
        )}
        {portions.length > 0 && (
          <Text style={styles.small}>
            {t(
              "The ingredients for one serving are added to the meal: you can change the grams.",
            )}
          </Text>
        )}

        {!mine && (
          <View style={styles.block}>
            <Tap
              style={[gymStyles.button, styles.wide]}
              onPress={toggleSaved}
              accessibilityRole="button"
              accessibilityState={{ selected: saved }}
              testID="user-recipe-save"
            >
              <Text style={gymStyles.buttonText}>
                {saved
                  ? copy
                    ? t("Remove from saved")
                    : t("Saved@@recipe")
                  : t("Save")}
              </Text>
            </Tap>
            {notKept && (
              <Text style={styles.problem} accessibilityRole="alert">
                {t("This recipe could not be kept on the phone. Try again.")}
              </Text>
            )}
            <Text style={styles.small}>
              {t(
                "A saved copy stays on your phone, with the author's name, even if the recipe is removed from MuW.",
              )}
            </Text>
          </View>
        )}

        {post && (
          <View testID="user-recipe-post">
            <DrawingReactions
              drawingId={posted.id}
              beside={<DrawingComments drawingId={posted.id} />}
            />
          </View>
        )}
      </ScrollView>
      <CookSteps
        visible={cooking}
        name={recipe.name}
        steps={recipe.steps}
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

/** A photo of the recipe on its page, in points: four to three. */
const PHOTO = { width: 280, height: 210 } as const;

const styles = StyleSheet.create({
  scroll: {
    flexShrink: 1,
  },
  content: {
    gap: space.lg,
    paddingBottom: space.lg,
  },
  top: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.sm,
  },
  titles: {
    flex: 1,
    gap: space.xs,
  },
  name: {
    ...font.heading,
    color: color.text,
  },
  photos: {
    gap: space.sm,
  },
  photo: {
    width: PHOTO.width,
    height: PHOTO.height,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  times: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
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
  ingredient: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.sm,
  },
  rowBelow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
  },
  grow: {
    flex: 1,
  },
  grams: {
    ...font.body,
    color: color.textMuted,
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
  text: {
    ...font.body,
    color: color.text,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  problem: {
    ...font.small,
    color: color.error,
  },
  centred: {
    textAlign: "center",
  },
  // One button as wide as the sheet, no taller than a button.
  wide: {
    flex: 0,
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
