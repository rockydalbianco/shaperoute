import { t, tLater } from "../i18n";
import { type Course, daysOf, stageOf } from "./courses";
import { levelName } from "./practiceText";

/**
 * The words of the yoga courses (TASK-531 part C, ADR-0426): the nine names
 * the user approved on 2026-12-02, and their descriptions and the titles of
 * their stages, approved with their four translations on 2026-12-04
 * (`out/yoga-corsi/TESTI-C.md`); and the eight of TASK-584 part B, approved
 * with their texts on 2026-12-08 (`out/yoga-corsi/v2/TESTI-B.md`).
 *
 * The splits are «Front splits»: «Splits» is already the splits of a run in
 * the app, and an English text has one translation.
 */

const NAMES: Readonly<Record<string, string>> = {
  course_beginners: tLater("Yoga for beginners"),
  course_sun: tLater("Sun salutation"),
  course_toes: tLater("Touch your toes"),
  course_splits: tLater("Front splits"),
  course_hips: tLater("Open hips"),
  course_back: tLater("Healthy back"),
  course_desk: tLater("Desk posture"),
  course_runners: tLater("Mobility for runners"),
  course_sleep: tLater("Better sleep"),
  course_core: tLater("Core strength"),
  course_balance: tLater("Better balance"),
  course_heart: tLater("Open heart"),
  course_breathe: tLater("Breathe"),
  course_twists: tLater("Twists"),
  course_upside: tLater("Arms and upside down"),
  course_cyclists: tLater("Yoga for cyclists"),
  course_journey: tLater("30-day journey"),
};

const ABOUT: Readonly<Record<string, string>> = {
  course_beginners: tLater(
    "The basic poses, one small step a day. No experience needed.",
  ),
  course_sun: tLater("The classic sequence, learned one piece at a time."),
  course_toes: tLater("Five minutes a day for the back of the legs and the hips."),
  course_splits: tLater(
    "The back of the legs first, then the front of the hips. Go only as far as feels good.",
  ),
  course_hips: tLater("Three weeks of hip openers, from seated poses to Pigeon."),
  course_back: tLater("Gentle moves and a little strength for the whole back."),
  course_desk: tLater(
    "Five minutes for neck, shoulders and chest after hours at a desk.",
  ),
  course_runners: tLater("Hips, legs and calves, on days with a run and days without."),
  course_sleep: tLater("Slow poses, mostly lying down, for the evening before bed."),
  course_core: tLater(
    "From planks on your knees to Boat and Side plank, two weeks for a stronger middle.",
  ),
  course_balance: tLater(
    "From Tree to Standing split, Hand to big toe and Half moon, ten days on one leg.",
  ),
  course_heart: tLater("From Baby cobra to Camel and Wheel, one step at a time."),
  course_breathe: tLater("Five minutes sitting tall, a new way of breathing each day."),
  course_twists: tLater(
    "Standing, seated and lying twists for a spine that turns with ease.",
  ),
  course_upside: tLater(
    "Arms first, then Crow and the first upside-down poses. Not with neck pain, high blood pressure or pregnancy.",
  ),
  course_cyclists: tLater(
    "Hips, thighs, back and neck after the bike, a week of gentle poses.",
  ),
  course_journey: tLater(
    "A month through the whole catalogue: every week a new theme, from 10 to 20 minutes.",
  ),
};

/** The titles of the stages, as `courses.ts` writes them: each is its own
 * key in the tables. */
export const STAGE_TITLES: readonly string[] = [
  tLater("Breath and ground"),
  tLater("Standing strong"),
  tLater("Opening up"),
  tLater("All together"),
  tLater("Piece by piece"),
  tLater("Slow salutation"),
  tLater("The whole salutation"),
  tLater("Back of the legs"),
  tLater("Hips and spine"),
  tLater("Folding deeper"),
  tLater("Hamstrings"),
  tLater("Front of the hips"),
  tLater("Toward the floor"),
  tLater("Gentle opening"),
  tLater("Going deeper"),
  tLater("Longer holds"),
  tLater("Moving the spine"),
  tLater("A stronger back"),
  tLater("Twist and release"),
  tLater("Neck and shoulders"),
  tLater("Chest and upper back"),
  tLater("Hips and calves"),
  tLater("Legs and back"),
  tLater("Slowing down"),
  tLater("Long breaths"),
  // TASK-584 part B.
  tLater("Knees down"),
  tLater("Full planks"),
  tLater("Boat and side plank"),
  tLater("Steady feet"),
  tLater("On one leg"),
  tLater("Into Half moon"),
  tLater("Small backbends"),
  tLater("Kneeling backbends"),
  tLater("Toward the wheel"),
  tLater("A breath a day"),
  tLater("Standing twists"),
  tLater("Seated and lying"),
  tLater("Strong arms"),
  tLater("Crow and side crow"),
  tLater("Upside down"),
  tLater("Hips and thighs"),
  tLater("Back and neck"),
  tLater("Grounding"),
  tLater("Building strength"),
  tLater("Hips and heart"),
  tLater("Balance and twists"),
  tLater("The whole month"),
];

/** A course's name in the app's language. */
export function courseName(course: Course): string {
  return t(NAMES[course.key] ?? course.key);
}

/** What a course is, in a sentence. */
export function courseAbout(course: Course): string {
  return t(ABOUT[course.key] ?? "");
}

/** The minutes of a day: «8 min», «5–10 min». */
export function courseMinutes(course: Course): string {
  return t("{minutes} min", { minutes: course.minutes.join("–") });
}

/** The line of a course in a list: «30 days · 5 min». */
export function courseLine(course: Course): string {
  return `${t("{days} days", { days: daysOf(course) })} · ${courseMinutes(course)}`;
}

/** The line under a course's name on its page: «14 days · 10 min a day ·
 * Gentle». */
export function courseFacts(course: Course): string {
  return [
    t("{days} days", { days: daysOf(course) }),
    t("{minutes} min a day", { minutes: course.minutes.join("–") }),
    levelName(course.level),
  ].join(" · ");
}

/** A day's title: «Day 4 · Standing strong». */
export function dayTitle(course: Course, day: number): string {
  return `${t("Day {day}", { day })} · ${t(stageOf(course, day).stage.title)}`;
}

/** The courses whose page says it is not medical advice, as the practice of
 * the back does: «Healthy back» is a name, not a cure. */
export const BACK_COURSES: readonly string[] = ["course_back"];
