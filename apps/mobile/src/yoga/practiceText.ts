import { t, tLater } from "../i18n";
import type { Composed } from "../stretch/compose";
import {
  type Practice,
  practiceByKey,
  type PracticeGroup,
  type PracticeLevel,
} from "./practices";

/**
 * The words of the yoga practices (TASK-531 part B3, ADR-0426): the names
 * of the practices and of their groups from the 28 texts the user approved
 * on 2026-12-02, and the ones approved on 2026-12-03 with their four
 * translations («{count} poses» and the line under each level).
 *
 * The goal of the back is «Back care» and the one of balance «Balancing»:
 * an English text has one translation, and «Back» and «Balance» are other
 * things in the app already.
 */

const NAMES: Readonly<Record<string, string>> = {
  yoga_flexibility: tLater("Flexibility"),
  yoga_strength: tLater("Strength"),
  yoga_balancing: tLater("Balancing"),
  yoga_relax: tLater("Relax"),
  yoga_energy: tLater("Energy"),
  yoga_backCare: tLater("Back care"),
  yoga_morning: tLater("Morning"),
  yoga_midday: tLater("Midday"),
  yoga_evening: tLater("Evening"),
  yoga_gentle: tLater("Gentle"),
  yoga_moderate: tLater("Moderate"),
  yoga_intense: tLater("Intense"),
};

/** A practice's name in the app's language; none for a key that is not a
 * practice's. */
export function practiceName(key: string): string | null {
  const name = NAMES[key];
  return name === undefined || practiceByKey(key) === undefined ? null : t(name);
}

const GROUP_TITLES: Readonly<Record<PracticeGroup, string>> = {
  goals: tLater("Goals"),
  timeOfDay: tLater("Time of day"),
  level: tLater("Level"),
};

/** A group's title: «Goals», «Time of day», «Level». */
export function groupTitle(group: PracticeGroup): string {
  return t(GROUP_TITLES[group]);
}

const LEVEL_NAMES: Readonly<Record<PracticeLevel, string>> = {
  gentle: tLater("Gentle"),
  moderate: tLater("Moderate"),
  intense: tLater("Intense"),
};

/** «Gentle», «Moderate», «Intense». */
export function levelName(level: PracticeLevel): string {
  return t(LEVEL_NAMES[level]);
}

const LEVEL_HINTS: Readonly<Record<PracticeLevel, string>> = {
  gentle: tLater("No intense poses"),
  moderate: tLater("Standing and balance"),
  intense: tLater("Planks, Crow, Camel"),
};

/** What a level is, beside its name on «Practice». */
export function levelHint(level: PracticeLevel): string {
  return t(LEVEL_HINTS[level]);
}

/** The lengths a practice comes in: «5 · 10 · 20 min», «8 min». */
export function lengthsLine(practice: Practice): string {
  return t("{minutes} min", { minutes: practice.minutes.join(" · ") });
}

/** A session in a line: «8 min · Gentle · 6 poses». A pose done twice is
 * one pose. */
export function sessionLine(practice: Practice, routine: Composed): string {
  const poses = new Set(routine.exercises.map((exercise) => exercise.key)).size;
  return [
    t("{minutes} min", { minutes: routine.choice.minutes }),
    levelName(practice.level),
    t("{count} poses", { count: poses }),
  ].join(" · ");
}

/** The practices whose page says it is not medical advice. */
export const BACK_PRACTICES: readonly string[] = ["yoga_backCare"];
