import session from "@shaperoute/shared-types/fixtures/session.json";

import { MEASURE_MONTH_FILE } from "../body/measureReminder";
import { forgetPhoneDataOf } from "./phoneOwners";

// The monthly reminder of the measurements (TASK-674 part A) is the
// account's: on or off and its last «Not now» go with the account's data,
// their copy too, and another account's stay (privacy condition 3).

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

test("the reminder's setting and its copy go with an account's data", () => {
  expect(MEASURE_MONTH_FILE).toBe("measure-month.json");
  const doc = (name: string) => `file:///documents/${name}`;
  const kept = (owner: number): string[] =>
    [`measure-month.${owner}.json`, `measure-month.json.${owner}.copy`].map((name) => {
      files.set(doc(name), "{}");
      return doc(name);
    });
  kept(ME);
  const others = kept(OTHER);
  forgetPhoneDataOf(ME);
  const left = [...files.keys()].filter((uri) => uri.includes("measure-month"));
  expect(left.sort()).toEqual([...others].sort());
});
