import session from "@shaperoute/shared-types/fixtures/session.json";

import { COURT_INDOOR_OUTBOX_FILE } from "../match/courtIndoorOut";
import { COURT_INDOOR_FILE } from "../match/courtIndoorStore";
import { forgetPhoneDataOf } from "./phoneOwners";

// The match of basketball, tennis or padel indoors under way and those
// waiting for the API go with an account's data, each with its copy, and
// stay its owner's (TASK-552 part D1b-A, as football's in B6b).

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

test("its court match indoors and those waiting go with an account's data", () => {
  expect(COURT_INDOOR_FILE).toBe("court-indoor-match.json");
  expect(COURT_INDOOR_OUTBOX_FILE).toBe("court-indoor-outbox.json");
  const doc = (name: string) => `file:///documents/${name}`;
  const kept = (owner: number): string[] =>
    [
      `court-indoor-match.${owner}.json`,
      `court-indoor-match.json.${owner}.copy`,
      `court-indoor-outbox.${owner}.json`,
      `court-indoor-outbox.json.${owner}.copy`,
    ].map((name) => {
      files.set(doc(name), "{}");
      return doc(name);
    });
  kept(ME);
  const others = kept(OTHER);
  forgetPhoneDataOf(ME);
  const left = [...files.keys()].filter((uri) =>
    /court-indoor-(match|outbox)/.test(uri),
  );
  expect(left.sort()).toEqual([...others].sort());
});
