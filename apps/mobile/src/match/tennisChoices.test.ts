import { setCurrentOwner } from "../account/currentOwner";
import {
  forgetTennisChoicesOf,
  loadTennisChoices,
  rememberTennisChoices,
  TENNIS_CHOICES_FILE,
} from "./tennisChoices";

// «Singles» or «Doubles», and padel's side, offered again the next time
// (TASK-552 part H2a, part 0 choice 1 bis), each account its own.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
});

test("none at first; what was chosen comes back", () => {
  expect(loadTennisChoices()).toEqual({ format: null, side: null });
  expect(rememberTennisChoices({ format: "doubles", side: null })).toBe(true);
  expect([...written.keys()].some((key) => key.endsWith(TENNIS_CHOICES_FILE))).toBe(
    true,
  );
  expect(rememberTennisChoices({ format: null, side: "left_side" })).toBe(true);
  // An empty choice keeps the one before.
  expect(loadTennisChoices()).toEqual({ format: "doubles", side: "left_side" });
  rememberTennisChoices({ format: "singles", side: "right_side" });
  expect(loadTennisChoices()).toEqual({ format: "singles", side: "right_side" });
});

test("each account its own, forgotten with its account", () => {
  rememberTennisChoices({ format: "doubles", side: "left_side" });
  setCurrentOwner(8);
  expect(loadTennisChoices()).toEqual({ format: null, side: null });
  rememberTennisChoices({ format: "singles", side: null });
  setCurrentOwner(7);
  expect(loadTennisChoices().format).toBe("doubles");
  forgetTennisChoicesOf(7);
  expect(loadTennisChoices()).toEqual({ format: null, side: null });
  setCurrentOwner(8);
  expect(loadTennisChoices().format).toBe("singles");
});

test("a broken file reads as nothing chosen", () => {
  const key = "file:///documents/" + TENNIS_CHOICES_FILE;
  written.set(key, JSON.stringify([{ format: "triples", side: null }]));
  expect(loadTennisChoices()).toEqual({ format: null, side: null });
});
