import { saveLanguageChoice } from "../i18n/language";
import { translate } from "../i18n/translate";
import {
  type Approved,
  APPROVED_GUIDES,
  APPROVED_NAMES,
  APPROVED_WORDS,
} from "./approvedTexts.testing";
import { PILATES_EXERCISES, TOOLS } from "./exercises";
import { SESSIONS } from "./sessions";
import {
  classicName,
  exerciseName,
  guideLine,
  GUIDES,
  LEVEL_NAMES,
  NAMES,
  POSITION_NAMES,
  SCREEN,
  SESSION_NAMES,
  sessionName,
  TOOL_NAMES,
} from "./texts";

// TASK-676 part C1: the texts word for word as the user approved them on
// 2026-12-23, in the five languages.

afterEach(() => saveLanguageChoice("phone"));

const inAll = (en: string): Approved => [
  en,
  translate("it", en),
  translate("de", en),
  translate("fr", en),
  translate("es", en),
];
const KEYS = PILATES_EXERCISES.map(({ key }) => key);

test("the words of block 1", () => {
  const shown = new Set<string>([
    ...Object.values(TOOL_NAMES),
    ...Object.values(SESSION_NAMES),
    ...Object.values(POSITION_NAMES),
    ...Object.values(SCREEN),
  ]);
  expect(APPROVED_WORDS).toHaveLength(26);
  for (const row of APPROVED_WORDS) {
    expect(shown.has(row[0])).toBe(true);
    expect(inAll(row[0])).toEqual(row);
  }
  // The others are the app's own already.
  const approved = new Set(APPROVED_WORDS.map(([en]) => en));
  expect([...shown].filter((en) => !approved.has(en))).toEqual([
    "Full body",
    "Standing",
  ]);
});

test("the 27 names of block 2, in the order of the exercises", () => {
  expect(Object.keys(NAMES)).toEqual(KEYS);
  expect(KEYS.map((key) => inAll(NAMES[key]))).toEqual(APPROVED_NAMES);
});

test("the two lines of each exercise of block 3", () => {
  expect(Object.keys(GUIDES)).toEqual(KEYS);
  expect(
    KEYS.flatMap((key) => [inAll(GUIDES[key].in), inAll(GUIDES[key].out)]),
  ).toEqual(APPROVED_GUIDES);
});

test("every session, tool, position and level has its name", () => {
  expect(Object.keys(SESSION_NAMES)).toEqual(SESSIONS.map(({ key }) => key));
  expect(Object.keys(TOOL_NAMES)).toEqual([...TOOLS]);
  for (const { position } of PILATES_EXERCISES) {
    expect(POSITION_NAMES[position]).toBeDefined();
  }
  expect(Object.values(LEVEL_NAMES)).toEqual(["Gentle", "Moderate", "Intense"]);
  saveLanguageChoice("it");
  expect(sessionName("pilates_reformerFull")).toBe("Reformer completo");
  expect(sessionName("yoga_core")).toBeNull();
});

test("the classic name is under the translated one, not twice the same", () => {
  expect(exerciseName("swimming")).toBe("Swimmer");
  expect(classicName("swimming")).toBe("Swimming");
  expect(classicName("runningInPlace")).toBe("Running");
  expect(classicName("hundred")).toBeNull();
  saveLanguageChoice("it");
  expect(exerciseName("hundred")).toBe("Cento");
  expect(classicName("hundred")).toBe("Hundred");
  expect(classicName("teaser")).toBeNull();
  expect(guideLine("teaser", "out")).toBe(
    "Sali fino a formare una V, poi scendi piano",
  );
  expect(exerciseName("squat")).toBeNull();
  expect(classicName("squat")).toBeNull();
  expect(guideLine("squat", "in")).toBeNull();
});
