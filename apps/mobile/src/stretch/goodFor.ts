import { goalsOf } from "../yoga/practices";
import { CATEGORIES } from "./categories";

/**
 * The yoga goals that say what a stretching category of the same name says
 * already («Back care», «Relax & breathe»): on a pose that has both, the
 * category alone is listed.
 */
const TWINS: Readonly<Record<string, string>> = {
  yoga_backCare: "backCare",
  yoga_relax: "relax",
};

/**
 * What an exercise is good for (TASK-520 part E, ADR-0415): the categories
 * that have it, in the catalog's order — the body's areas first, then the
 * moments, the sports, intimacy and the rest. The exercise's page lists
 * them by name.
 *
 * The goals of yoga that have it come after them (TASK-531 part B3,
 * ADR-0426): the only thing a yoga pose no stretching category has is
 * good for.
 */
export function goodFor(exercise: string): string[] {
  const categories = CATEGORIES.filter((category) =>
    category.exercises.includes(exercise),
  ).map((category) => category.key);
  const goals = goalsOf(exercise).filter((key) => !categories.includes(TWINS[key]));
  return [...categories, ...goals];
}
