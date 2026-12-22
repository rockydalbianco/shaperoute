import { useSyncExternalStore } from "react";

import { dayOf, type Diary, diaryOfMonth, diaryWithDay, eatenAsPlanned } from "./diary";
import {
  ACTIVITY_KCAL,
  type EnergyEdits,
  REST_KCAL_PER_DAY,
  withActivityKcal,
  withRest,
} from "./energyEdits";
import type { Food } from "./foods";
import { addDays, type LocalDay, localDayOf, monthOf, type Weekday } from "./localDay";
import {
  loadDiaryMonth,
  loadOwnFoods,
  loadOwnRecipes,
  loadPlan,
  loadSettings,
  type NutritionSettings,
  saveDiaryMonth,
  saveOwnFoods,
  saveOwnRecipes,
  savePlan,
  saveSettings,
} from "./nutritionStore";
import {
  addOwnFood,
  changeOwnFood,
  type OwnFoodFields,
  type OwnFoods,
  removeOwnFood,
} from "./ownFoods";
import {
  type OwnRecipes,
  type RecipeVersion,
  withOwnRecipe,
  withoutOwnRecipe,
} from "./ownRecipes";
import { targetOf } from "./ownTarget";
import {
  copyDay,
  type DayMeals,
  type Meal,
  NO_MEALS,
  planWithDay,
  type Portion,
  planWithFood,
  type WeekPlan,
} from "./plan";
import { oneServing } from "./recipeMath";
import { recentPortions } from "./recentPortions";
import { canCopyDayBefore, withMealOfDayBefore } from "./sameAsDayBefore";
import type { Purpose } from "./targetEstimate";
import { type DayKind, dayKindOf, withDayKind } from "./trainingDay";

/**
 * What «Nutrition» holds while the app is open (TASK-489 part B, ADR-0397):
 * the user's foods, their plan, their settings and the months of the diary
 * that were looked at, read from the phone once and written back at every
 * change (nutritionStore.ts). One copy for the whole app: the page opened
 * from the sport panel and the «Food» tab of the training mode show the
 * same day.
 *
 * Nothing here leaves the phone.
 */

type State = {
  readonly settings: NutritionSettings;
  readonly ownFoods: OwnFoods;
  readonly plan: WeekPlan;
  /** The recipes as the user changed them (part L). */
  readonly ownRecipes: OwnRecipes;
};

let state: State | null = null;
/** The months of the diary read so far, by «YYYY-MM». */
const months = new Map<string, Diary>();
const listeners = new Set<() => void>();

function current(): State {
  state ??= {
    settings: loadSettings(),
    ownFoods: loadOwnFoods(),
    plan: loadPlan(),
    ownRecipes: loadOwnRecipes(),
  };
  return state;
}

function change(next: State): void {
  state = next;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Told each time something of «Nutrition» changes: for a screen outside
 * it that shows one of its numbers (useListKcal.ts). */
export const subscribeNutrition = subscribe;

/** The energy the user corrected by hand, as it is now. */
export function energyEdits(): EnergyEdits {
  return current().settings.edits;
}

/** The month of the diary, read from the phone the first time it is asked. */
function monthOfDiary(month: string): Diary {
  let diary = months.get(month);
  if (diary === undefined) {
    diary = loadDiaryMonth(month);
    months.set(month, diary);
  }
  return diary;
}

/** What was written on `day`; no portion in any meal for a day with nothing. */
export function mealsOn(day: LocalDay): DayMeals {
  return dayOf(monthOfDiary(monthOf(day)), day) ?? NO_MEALS;
}

/** `meals` become the whole of `day`; false when the phone did not keep it. */
export function writeDay(day: LocalDay, meals: DayMeals): boolean {
  const month = monthOf(day);
  const diary = diaryOfMonth(diaryWithDay(monthOfDiary(month), day, meals), month);
  months.set(month, diary);
  change({ ...current() });
  return saveDiaryMonth(month, diary);
}

/**
 * «Eaten as planned»: `day` becomes what the plan has for its day of the
 * week, as the plan is now. Nothing changes with nothing planned that day.
 */
export function writeDayAsPlanned(day: LocalDay): boolean {
  const month = monthOf(day);
  const before = monthOfDiary(month);
  const diary = diaryOfMonth(eatenAsPlanned(before, day, current().plan), month);
  if (diary[day] === before[day]) {
    return true;
  }
  months.set(month, diary);
  change({ ...current() });
  return saveDiaryMonth(month, diary);
}

/** «Recent» for `meal` of `day` (TASK-614): read from the diary, nothing
 * kept beside it. */
export function recentFor(day: LocalDay, meal: Meal): Portion[] {
  return recentPortions(mealsOn, day, meal, current().ownFoods.foods);
}

/** Whether «Same as yesterday» has something to copy into `meal` of `day`:
 * the meal is empty and the day before had it. */
export function canWriteMealAsDayBefore(day: LocalDay, meal: Meal): boolean {
  return canCopyDayBefore(mealsOn(day), mealsOn(addDays(day, -1)), meal);
}

/** «Same as yesterday»: the empty `meal` of `day` takes the same meal of
 * the day before. A meal with something in it is left as it is. */
export function writeMealAsDayBefore(day: LocalDay, meal: Meal): boolean {
  const meals = mealsOn(day);
  const next = withMealOfDayBefore(meals, mealsOn(addDays(day, -1)), meal);
  return next === meals ? true : writeDay(day, next);
}

function writePlan(plan: WeekPlan): boolean {
  change({ ...current(), plan });
  return savePlan(plan);
}

/** `meals` become what the plan has for `weekday`. */
export function writePlanDay(weekday: Weekday, meals: DayMeals): boolean {
  return writePlan(planWithDay(current().plan, weekday, meals));
}

/** The plan of `from` written over the one of `to`. */
export function copyPlanDay(from: Weekday, to: Weekday): boolean {
  return writePlan(copyDay(current().plan, from, to));
}

function writeSettings(settings: NutritionSettings): boolean {
  change({ ...current(), settings });
  return saveSettings(settings);
}

/** «I understand»: the notice is not shown again. */
export function seeNotice(): boolean {
  return writeSettings({ ...current().settings, noticeSeen: true });
}

/** The invitation at the end of an activity was shown once more (part I). */
export function seeInvite(): boolean {
  const { settings } = current();
  return writeSettings({
    ...settings,
    invite: { ...settings.invite, seen: settings.invite.seen + 1 },
  });
}

/** Why the user is here, as they said at the door (part J); null when
 * they skipped. */
export function writePurpose(purpose: Purpose | null): boolean {
  return writeSettings({ ...current().settings, purpose });
}

/** «Not now» on the invitation: it is not shown again. */
export function dismissInvite(): boolean {
  const { settings } = current();
  return writeSettings({ ...settings, invite: { ...settings.invite, off: true } });
}

/**
 * «My daily target» as the user wrote it, or none with null; `fromEstimate`
 * when it is MuW's estimate taken with «Use this number» (part K1). False
 * when `kcal` is not a target (ownTarget.ts): nothing changes then.
 *
 * `training` is the number «On training days» (TASK-647): left as it is
 * when not given, taken away with null; no target takes it away too. False,
 * and nothing changes, when it is given and not a target.
 */
export function writeTarget(
  kcal: number | null,
  fromEstimate = false,
  training?: number | null,
): boolean {
  const target = kcal === null ? null : targetOf(kcal);
  if (kcal !== null && target === null) {
    return false;
  }
  const settings = current().settings;
  const trainingTarget =
    training === undefined
      ? settings.trainingTarget
      : training === null
        ? null
        : targetOf(training);
  if (training !== undefined && training !== null && trainingTarget === null) {
    return false;
  }
  writeSettings({
    ...settings,
    target,
    targetFromEstimate: target !== null && fromEstimate,
    trainingTarget: target === null ? null : trainingTarget,
  });
  return true;
}

/**
 * The user's tap on `day` (TASK-647): marked a training day or a rest day,
 * `byRule` being what its activities make of it (trainingDay.ts). A tap
 * back to the rule takes the mark away. False for a day that cannot be
 * marked (after today, or older than the marks kept): nothing changes then.
 */
export function writeDayKind(
  day: LocalDay,
  kind: DayKind,
  byRule: DayKind,
  now: Date = new Date(),
): boolean {
  const settings = current().settings;
  const dayKinds = withDayKind(settings.dayKinds, day, kind, byRule, localDayOf(now));
  if (dayKindOf(day, byRule === "training", dayKinds) !== kind) {
    return false;
  }
  return writeSettings({ ...settings, dayKinds });
}

function inRange(kcal: number, range: { min: number; max: number }): boolean {
  const whole = Math.round(kcal);
  return Number.isFinite(kcal) && whole >= range.min && whole <= range.max;
}

/**
 * The kilocalories a day the body spends at rest, as the user wrote them
 * (energyEdits.ts), or MuW's estimate again with null. False when `kcal`
 * is not a number the field takes: nothing changes then.
 */
export function writeRest(kcal: number | null): boolean {
  if (kcal !== null && !inRange(kcal, REST_KCAL_PER_DAY)) {
    return false;
  }
  const settings = current().settings;
  writeSettings({ ...settings, edits: withRest(settings.edits, kcal) });
  return true;
}

/**
 * The kilocalories of the activity `key` as the user wrote them, or MuW's
 * estimate again with null. Kept on this phone only: the activity, its
 * post and what Apple Health has of it are not touched.
 */
export function writeActivityKcal(key: string, kcal: number | null): boolean {
  if (kcal !== null && !inRange(kcal, ACTIVITY_KCAL)) {
    return false;
  }
  const settings = current().settings;
  writeSettings({ ...settings, edits: withActivityKcal(settings.edits, key, kcal) });
  return true;
}

/** A new food of the user's; null when its name or numbers make no sense. */
export function addFood(fields: OwnFoodFields): Food | null {
  const now = current();
  const added = addOwnFood(now.ownFoods, fields);
  if (added === null) {
    return null;
  }
  change({ ...now, ownFoods: added.own });
  saveOwnFoods(added.own);
  return added.food;
}

/**
 * A food of the user's rewritten. The plan counts with it from here on;
 * the days already in the diary keep the food as it was (plan.ts).
 */
export function changeFood(key: string, fields: OwnFoodFields): Food | null {
  const now = current();
  const changed = changeOwnFood(now.ownFoods, key, fields);
  if (changed === null) {
    return null;
  }
  const plan = planWithFood(now.plan, changed.food);
  change({ ...now, ownFoods: changed.own, plan });
  saveOwnFoods(changed.own);
  savePlan(plan);
  return changed.food;
}

/** A food of the user's taken out of the list: plan and diary keep the
 * portions that were written with it. */
export function removeFood(key: string): void {
  const now = current();
  const ownFoods = removeOwnFood(now.ownFoods, key);
  change({ ...now, ownFoods });
  saveOwnFoods(ownFoods);
}

function writeOwnRecipes(ownRecipes: OwnRecipes): boolean {
  change({ ...current(), ownRecipes });
  return saveOwnRecipes(ownRecipes);
}

/** `version` becomes the user's recipe `id` («Changed by you»); MuW's own
 * version again forgets it. */
export function writeRecipe(id: string, version: RecipeVersion): boolean {
  return writeOwnRecipes(withOwnRecipe(current().ownRecipes, id, version));
}

/** «Back to MuW's recipe»: the user's version of `id` is forgotten. */
export function resetRecipe(id: string): boolean {
  return writeOwnRecipes(withoutOwnRecipe(current().ownRecipes, id));
}

/** `meals` with the ingredients of one serving of `version` at the end of
 * `meal`, one portion each, as foods like any other. */
function withServing(meals: DayMeals, meal: Meal, version: RecipeVersion): DayMeals {
  return {
    ...meals,
    [meal]: [...meals[meal], ...oneServing(version.ingredients, version.servings)],
  };
}

/** «Add to diary»: one serving of `version` into `meal` of `day`. */
export function addRecipeToDay(
  day: LocalDay,
  meal: Meal,
  version: RecipeVersion,
): boolean {
  return writeDay(day, withServing(mealsOn(day), meal, version));
}

/** «Add to my plan»: one serving of `version` into `meal` of `weekday`. */
export function addRecipeToPlan(
  weekday: Weekday,
  meal: Meal,
  version: RecipeVersion,
): boolean {
  return writePlanDay(weekday, withServing(current().plan[weekday], meal, version));
}

/** Forgets what was read, so that the next look reads the phone again: for
 * the tests, which each start from their own files. */
export function forgetNutrition(): void {
  state = null;
  months.clear();
  for (const listener of listeners) {
    listener();
  }
}

export type Nutrition = {
  settings: NutritionSettings;
  ownFoods: OwnFoods;
  plan: WeekPlan;
  ownRecipes: OwnRecipes;
  /** What was written on a day, as it is now. */
  mealsOn: (day: LocalDay) => DayMeals;
};

/** «Nutrition» as it is now; the component is drawn again when it changes. */
export function useNutrition(): Nutrition {
  const now = useSyncExternalStore(subscribe, current, current);
  return {
    settings: now.settings,
    ownFoods: now.ownFoods,
    plan: now.plan,
    ownRecipes: now.ownRecipes,
    mealsOn,
  };
}
