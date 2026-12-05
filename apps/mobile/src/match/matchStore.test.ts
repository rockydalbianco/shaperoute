import { setCurrentOwner } from "../account/currentOwner";
import { forgetMatchOf, loadMatch, MATCH_FILE, saveMatch } from "./matchStore";
import { newMatch, tap, whistle } from "./matchState";

// The match under way survives an app closed in the middle (TASK-552 part
// B3), each account its own (TASK-507).

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const T0 = 1_800_000_000_000;

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
});

test("kept, read again as it was, forgotten with null", () => {
  const m = tap(whistle(newMatch("futsal", T0), T0 + 1000), "goal", T0 + 5000);
  expect(saveMatch(m)).toBe(true);
  expect([...written.keys()].some((uri) => uri.endsWith(MATCH_FILE))).toBe(true);
  expect(loadMatch()).toEqual(m);
  saveMatch(null);
  expect(loadMatch()).toBeNull();
});

test("another account's match waits hidden, and goes with its account", () => {
  saveMatch(newMatch("football", T0));
  setCurrentOwner(8);
  expect(loadMatch()).toBeNull();
  saveMatch(newMatch("futsal", T0 + 1));
  setCurrentOwner(7);
  expect(loadMatch()?.sport).toBe("football");
  forgetMatchOf(7);
  expect(loadMatch()).toBeNull();
  setCurrentOwner(8);
  expect(loadMatch()?.sport).toBe("futsal");
});

test("a file that is not a match is no match", () => {
  saveMatch(newMatch("football", T0));
  const uri = [...written.keys()].find((key) => key.endsWith(MATCH_FILE)) ?? "";
  written.set(uri, JSON.stringify([{ sport: "golf", startedMs: T0 }]));
  written.delete(`${uri}.copy`);
  expect(loadMatch()).toBeNull();
});
