/**
 * «My setup» (TASK-630 part A, the user's choices of 2026-12-21): one note
 * per exercise, at most 80 characters, kept only on this phone for the
 * account signed in.
 */
import { setCurrentOwner } from "../account/currentOwner";
import {
  cleanSetup,
  EXERCISE_SETUP_FILE,
  exerciseSetup,
  forgetExerciseSetups,
  saveExerciseSetup,
  SETUP_MAX,
  setupKeyOf,
  setupsFrom,
  withSetup,
} from "./exerciseSetup";
import { historyKey } from "./exerciseHistory";

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const PATH = `file:///documents/${EXERCISE_SETUP_FILE}`;

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetExerciseSetups();
});

describe("a note as kept", () => {
  test("on one line, without spaces at the ends", () => {
    expect(cleanSetup("  Seat 4\n·  narrow grip ")).toBe("Seat 4 · narrow grip");
    expect(cleanSetup("   ")).toBe("");
  });

  test("at most 80 characters", () => {
    expect(SETUP_MAX).toBe(80);
    expect(cleanSetup("x".repeat(120))).toHaveLength(80);
  });
});

describe("the key of an exercise", () => {
  test("the same as its history's", () => {
    expect(setupKeyOf({ exercise: "leg_press" })).toBe(
      historyKey({ exercise: "leg_press", kind: "load" }),
    );
    expect(setupKeyOf({ name: "  My  Row " })).toBe(
      historyKey({ name: "my row", kind: "load" }),
    );
  });

  test("none when the history names none", () => {
    expect(setupKeyOf({})).toBeNull();
    expect(setupKeyOf({ name: "  " })).toBeNull();
  });
});

describe("the notes of a file", () => {
  test("every note that reads, the rest left out", () => {
    expect(
      setupsFrom({
        leg_press: " Seat 4 ",
        row: 3,
        "": "x",
        empty: "  ",
        "name:my row": "Pin 6",
      }),
    ).toEqual({ leg_press: "Seat 4", "name:my row": "Pin 6" });
    expect(setupsFrom(null)).toEqual({});
    expect(setupsFrom(["Seat 4"])).toEqual({});
  });

  test("a note set, changed, and taken out when empty", () => {
    const one = withSetup({}, "leg_press", "Seat 4");
    expect(one).toEqual({ leg_press: "Seat 4" });
    expect(withSetup(one, "leg_press", "Seat 5")).toEqual({ leg_press: "Seat 5" });
    expect(withSetup(one, "leg_press", " ")).toEqual({});
  });
});

describe("kept on the phone", () => {
  test("a note stays after the app closes, for that exercise only", () => {
    expect(saveExerciseSetup("leg_press", "Seat 4 · pin 6")).toBe(true);
    forgetExerciseSetups();
    expect(exerciseSetup("leg_press")).toBe("Seat 4 · pin 6");
    expect(exerciseSetup("chest_press_machine")).toBe("");
  });

  test("the last note taken out removes the file", () => {
    saveExerciseSetup("leg_press", "Seat 4");
    expect(files.has(PATH)).toBe(true);
    saveExerciseSetup("leg_press", "");
    expect(files.has(PATH)).toBe(false);
    forgetExerciseSetups();
    expect(exerciseSetup("leg_press")).toBe("");
  });

  test("a broken file reads as no notes", () => {
    files.set(PATH, "{not json");
    expect(exerciseSetup("leg_press")).toBe("");
  });
});
