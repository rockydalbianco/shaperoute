import { File, Paths } from "expo-file-system";

import { isLocalDay, type LocalDay } from "../localDay";
import { type Meal, MEALS } from "../plan";

/**
 * The photos of the meals (TASK-489 part M, ADR-0397 note 10; the user's
 * choice «Buttata dal server, tenuta sul telefono»): the photo a list was
 * read from stays on this phone, beside the meal, until the user removes
 * it. Files of the app's documents like the rest of «Nutrition»
 * (nutritionStore.ts): they go to no server and stay after logging out.
 *
 * What is kept is the JPEG already made small (pickFoodPhoto.ts), never
 * the file of the library.
 */

const NAME = /^nutrition-photo-(\d{4}-\d{2}-\d{2})-([a-z]+)-(\d+)\.jpg$/;

/** The file of a photo of `meal` of `day`, chosen at `at` (milliseconds):
 * a meal can have more than one. */
export function mealPhotoName(day: LocalDay, meal: Meal, at: number): string {
  return `nutrition-photo-${day}-${meal}-${Math.max(0, Math.floor(at))}.jpg`;
}

/** The day and the meal a photo's name says; null when `name` is not the
 * name of a meal's photo (so nothing else is ever read or removed here). */
export function mealOfPhoto(name: unknown): { day: LocalDay; meal: Meal } | null {
  const found = typeof name === "string" ? NAME.exec(name) : null;
  if (found === null) {
    return null;
  }
  const [, day, meal] = found;
  return isLocalDay(day) && (MEALS as readonly string[]).includes(meal)
    ? { day, meal: meal as Meal }
    : null;
}

/** Keeps the JPEG `base64` as `name`. Whether the phone kept it: a full
 * phone refuses, and the meal then has its foods and no photo. */
export function keepMealPhoto(name: string, base64: string): boolean {
  if (mealOfPhoto(name) === null || base64 === "") {
    return false;
  }
  try {
    const file = new File(Paths.document, name);
    file.create({ overwrite: true });
    file.write(base64, { encoding: "base64" });
    return true;
  } catch {
    return false;
  }
}

/** Where the photo `name` is, to show it; null when the phone has none. */
export function mealPhotoUri(name: string): string | null {
  if (mealOfPhoto(name) === null) {
    return null;
  }
  try {
    const file = new File(Paths.document, name);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

/** «Remove photo»: true when the phone no longer has it. */
export function removeMealPhoto(name: string): boolean {
  if (mealOfPhoto(name) === null) {
    return false;
  }
  try {
    const file = new File(Paths.document, name);
    if (file.exists) {
      file.delete();
    }
    return true;
  } catch {
    return false;
  }
}
