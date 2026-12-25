import session from "@shaperoute/shared-types/fixtures/session.json";

import { LOGBOOK_BEFORE_FILE } from "../air/logbookBefore";
import { forgetPhoneDataOf } from "./phoneOwners";

// The flights before MuW written in the logbook (TASK-645) are the
// account's: they go with the account's data, their copy too, and another
// account's stay.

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

test("the flights before MuW and their copy go with an account's data", () => {
  expect(LOGBOOK_BEFORE_FILE).toBe("logbook-before.json");
  const doc = (name: string) => `file:///documents/${name}`;
  const kept = (owner: number): string[] =>
    [`logbook-before.${owner}.json`, `logbook-before.json.${owner}.copy`].map(
      (name) => {
        files.set(doc(name), "{}");
        return doc(name);
      },
    );
  kept(ME);
  const others = kept(OTHER);
  forgetPhoneDataOf(ME);
  const left = [...files.keys()].filter((uri) => uri.includes("logbook-before"));
  expect(left.sort()).toEqual([...others].sort());
});
