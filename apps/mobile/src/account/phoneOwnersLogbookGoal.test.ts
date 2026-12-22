import session from "@shaperoute/shared-types/fixtures/session.json";

import { LOGBOOK_GOAL_FILE } from "../air/logbookGoal";
import { forgetPhoneDataOf } from "./phoneOwners";

// The goal for the year written in the logbook (TASK-655) is the account's:
// it goes with the account's data, its copy too, and another account's
// stays.

jest.mock("expo-secure-store", () =>
  jest.requireActual<typeof import("./testing")>("./testing").memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const ME = session.user.id;
const OTHER = ME + 1;

beforeEach(() => {
  files.clear();
});

test("the goal for the year and its copy go with an account's data", () => {
  expect(LOGBOOK_GOAL_FILE).toBe("logbook-goal.json");
  const doc = (name: string) => `file:///documents/${name}`;
  const kept = (owner: number): string[] =>
    [`logbook-goal.${owner}.json`, `logbook-goal.json.${owner}.copy`].map((name) => {
      files.set(doc(name), "{}");
      return doc(name);
    });
  kept(ME);
  const others = kept(OTHER);
  forgetPhoneDataOf(ME);
  const left = [...files.keys()].filter((uri) => uri.includes("logbook-goal"));
  expect(left.sort()).toEqual([...others].sort());
});
