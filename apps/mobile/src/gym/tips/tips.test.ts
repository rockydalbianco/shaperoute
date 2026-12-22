import { LANGUAGES } from "../../i18n/languages";
import { GYM_EXERCISES } from "../catalog";
import { TIPS, tipsOf } from ".";

// TASK-636 part B: the texts are the ones the user approved, group by
// group (docs/tasks/TASK-636-texts.md).

/**
 * Exercises whose tips are not approved yet: the two rotations of TASK-634,
 * written after they are in the catalog. Their guide shows no tips.
 */
const NOT_WRITTEN_YET: readonly string[] = [
  "shoulder_internal_rotation",
  "shoulder_external_rotation",
];

const languages = LANGUAGES.map((option) => option.id);

const keys = GYM_EXERCISES.map((exercise) => exercise.key).filter(
  (key) => !NOT_WRITTEN_YET.includes(key),
);

test("every exercise has two tips and an easier way, in every language", () => {
  expect(keys.length).toBeGreaterThanOrEqual(106);
  for (const language of languages) {
    for (const key of keys) {
      const tips = tipsOf(key, language);
      expect([language, key, tips?.length]).toEqual([language, key, 3]);
      for (const text of tips ?? []) {
        expect(text.trim()).not.toBe("");
        expect(text).toBe(text.trim());
      }
    }
  }
});

test("no language has tips for an exercise that is not in the catalog", () => {
  const catalog = new Set(GYM_EXERCISES.map((exercise) => exercise.key));
  for (const language of languages) {
    expect(Object.keys(TIPS[language]).filter((key) => !catalog.has(key))).toEqual([]);
  }
});

test("every language has the same exercises", () => {
  for (const language of languages) {
    expect(Object.keys(TIPS[language])).toEqual(Object.keys(TIPS.en));
  }
});

test("an exercise the user named has no tips", () => {
  expect(tipsOf("my own move", "it")).toBeNull();
});
