import session from "@shaperoute/shared-types/fixtures/session.json";

import {
  EXERCISE_SETUP_FILE,
  exerciseSetup,
  forgetExerciseSetups,
  saveExerciseSetup,
} from "../gym/exerciseSetup";
import { setCurrentOwner } from "./currentOwner";
import { forgetPhoneDataOf } from "./phoneOwners";

// The «My setup» notes kept on the phone (TASK-630, the user's «Sì, solo
// telefono»): each account reads its own, and they go with the account's
// data, their copy too.

jest.mock("expo-secure-store", () =>
  jest.requireActual<typeof import("./testing")>("./testing").memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const ME = session.user.id;
const OTHER = ME + 1;

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetExerciseSetups();
});

afterAll(() => {
  setCurrentOwner(null);
});

test("each account reads its own notes", () => {
  expect(EXERCISE_SETUP_FILE).toBe("gym-setup.json");
  setCurrentOwner(ME);
  expect(saveExerciseSetup("leg_press", "Seat 4")).toBe(true);
  expect(exerciseSetup("leg_press")).toBe("Seat 4");
  setCurrentOwner(OTHER);
  expect(exerciseSetup("leg_press")).toBe("");
  setCurrentOwner(ME);
  expect(exerciseSetup("leg_press")).toBe("Seat 4");
});

test("the notes and their copy go with an account's data", () => {
  const doc = (name: string) => `file:///documents/${name}`;
  const kept = (owner: number): string[] =>
    [`gym-setup.${owner}.json`, `gym-setup.json.${owner}.copy`].map((name) => {
      files.set(doc(name), "{}");
      return doc(name);
    });
  kept(ME);
  const others = kept(OTHER);
  forgetPhoneDataOf(ME);
  const left = [...files.keys()].filter((uri) => uri.includes("gym-setup"));
  expect(left.sort()).toEqual([...others].sort());
});
