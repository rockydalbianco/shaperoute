import { setCurrentOwner } from "../account/currentOwner";
import { forgetNamesOf, namesOf, NAMES_SHOWN, rememberNames } from "./matchNames";

// The teams and opponents already written come back as choices (TASK-552
// part B3, part 0 choice 6), the last used first.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
});

test("the last used first, one name whatever its capitals", () => {
  rememberNames("Bar Sport", "Real Stazione");
  rememberNames(" Amici ", null);
  rememberNames("bar sport", "Old Boys");
  expect(namesOf("team")).toEqual(["bar sport", "Amici"]);
  expect(namesOf("opponent")).toEqual(["Old Boys", "Real Stazione"]);
});

test("as many as fit the choices; nothing for empty names", () => {
  for (let i = 0; i < 10; i += 1) {
    rememberNames(`Team ${i}`, "   ");
  }
  expect(namesOf("team")).toHaveLength(NAMES_SHOWN);
  expect(namesOf("team")[0]).toBe("Team 9");
  expect(namesOf("opponent")).toEqual([]);
});

test("each account its own", () => {
  rememberNames("Bar Sport", null);
  setCurrentOwner(8);
  expect(namesOf("team")).toEqual([]);
  rememberNames("Circolo", null);
  forgetNamesOf(7);
  setCurrentOwner(7);
  expect(namesOf("team")).toEqual([]);
  setCurrentOwner(8);
  expect(namesOf("team")).toEqual(["Circolo"]);
});
