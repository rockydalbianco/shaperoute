import session from "@shaperoute/shared-types/fixtures/session.json";

import { FLIGHT_NOTES_FILE } from "../air/flightNotes";
import { forgetPhoneDataOf } from "./phoneOwners";

// The notes the pilot wrote on the flights (TASK-659) are the account's:
// they go with the account's data, their copy too, and another account's
// stay (the Coordinatore's condition 1).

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

test("the flight notes and their copy go with an account's data", () => {
  expect(FLIGHT_NOTES_FILE).toBe("flight-notes.json");
  const doc = (name: string) => `file:///documents/${name}`;
  const kept = (owner: number): string[] =>
    [`flight-notes.${owner}.json`, `flight-notes.json.${owner}.copy`].map((name) => {
      files.set(doc(name), "{}");
      return doc(name);
    });
  kept(ME);
  const others = kept(OTHER);
  forgetPhoneDataOf(ME);
  const left = [...files.keys()].filter((uri) => uri.includes("flight-notes"));
  expect(left.sort()).toEqual([...others].sort());
});
