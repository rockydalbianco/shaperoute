import session from "@shaperoute/shared-types/fixtures/session.json";

import { PILATES_EQUIPMENT_FILE } from "../pilates/equipment";
import { forgetPhoneDataOf } from "./phoneOwners";

// The pilates tools someone has (TASK-676 part C1) are the account's: they
// go with its data, their copy too, and another account's stay.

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

test("the pilates tools one has and their copy go with an account's data", () => {
  expect(PILATES_EQUIPMENT_FILE).toBe("pilates-equipment.json");
  const doc = (name: string) => `file:///documents/${name}`;
  const kept = (owner: number): string[] =>
    [`pilates-equipment.${owner}.json`, `pilates-equipment.json.${owner}.copy`].map(
      (name) => {
        files.set(doc(name), "{}");
        return doc(name);
      },
    );
  kept(ME);
  const others = kept(OTHER);
  forgetPhoneDataOf(ME);
  const left = [...files.keys()].filter((uri) => uri.includes("pilates-equipment"));
  expect(left.sort()).toEqual([...others].sort());
});
