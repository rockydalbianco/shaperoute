import session from "@shaperoute/shared-types/fixtures/session.json";

import { LINEUP_FILE } from "../match/lineup/lineupStore";
import { forgetPhoneDataOf } from "./phoneOwners";

// The lineups and their nicknames (TASK-579 part A1) are the account's:
// they go with its data, the copy too, and another account's stay.

jest.mock("expo-secure-store", () =>
  jest.requireActual<typeof import("./testing")>("./testing").memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const ME = session.user.id;
const OTHER = ME + 1;

test("the lineups and their copy go with an account's data", () => {
  expect(LINEUP_FILE).toBe("lineups.json");
  const keep = (owner: number): string[] =>
    [`lineups.${owner}.json`, `lineups.json.${owner}.copy`].map((name) => {
      files.set(`file:///documents/${name}`, "{}");
      return `file:///documents/${name}`;
    });
  keep(ME);
  const others = keep(OTHER);
  forgetPhoneDataOf(ME);
  const left = [...files.keys()].filter((uri) => uri.includes("lineups"));
  expect(left.sort()).toEqual([...others].sort());
});
