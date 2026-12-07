import type { StretchRoutinePosted } from "@shaperoute/shared-types";

import { routineLine } from "../feed/RoutinePostTile";
import { saveLanguageChoice } from "../i18n/language";

// «1 exercise», not «1 exercises» (TASK-571 part D1): the line under a
// routine says its minutes and its exercises in the singular with one, in
// every language, as the gym's lists already do.

afterEach(() => saveLanguageChoice("phone"));

function routine(count: number): StretchRoutinePosted {
  return {
    name: "Short",
    items: Array.from({ length: count }, () => ({ exercise: "quad", seconds: 30 })),
  };
}

test("one exercise is one exercise", () => {
  expect(routineLine(routine(1))).toMatch(/^\d+ min · 1 exercise$/);
});

test("more than one is plural, and none is plural in English", () => {
  expect(routineLine(routine(3))).toMatch(/^\d+ min · 3 exercises$/);
  expect(routineLine(routine(0))).toBe("0 min · 0 exercises");
});

test("in Italian and German the singular too", () => {
  saveLanguageChoice("it");
  expect(routineLine(routine(1))).toMatch(/^\d+ min · 1 esercizio$/);
  expect(routineLine(routine(2))).toMatch(/^\d+ min · 2 esercizi$/);
  saveLanguageChoice("de");
  expect(routineLine(routine(1))).toMatch(/^\d+ Min\. · 1 Übung$/);
});

test("in French none is singular, as French says it", () => {
  saveLanguageChoice("fr");
  expect(routineLine(routine(0))).toBe("0 min · 0 exercice");
  expect(routineLine(routine(2))).toMatch(/^\d+ min · 2 exercices$/);
});
