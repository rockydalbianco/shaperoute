import session from "@shaperoute/shared-types/fixtures/session.json";

import { LOGBOOK_FILE, type LogbookStore, phoneLogbookShelf } from "../air/logbookData";
import { setCurrentOwner } from "./currentOwner";
import { forgetPhoneDataOf } from "./phoneOwners";

// The flight logbook kept on the phone (TASK-617) is the account's: each
// account reads its own, and it goes with the account's data, its copy too.

jest.mock("expo-secure-store", () =>
  jest.requireActual<typeof import("./testing")>("./testing").memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const ME = session.user.id;
const OTHER = ME + 1;

function store(owner: string): LogbookStore {
  return {
    owner,
    total: 1,
    newestMs: 0,
    read: 1,
    partial: false,
    flights: [],
    sites: {},
  };
}

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
});

afterAll(() => {
  setCurrentOwner(null);
});

test("each account reads its own logbook", () => {
  expect(LOGBOOK_FILE).toBe("logbook.json");
  setCurrentOwner(ME);
  expect(phoneLogbookShelf.save(store("me"))).toBe(true);
  expect(phoneLogbookShelf.load()?.owner).toBe("me");
  setCurrentOwner(OTHER);
  expect(phoneLogbookShelf.load()).toBeNull();
  setCurrentOwner(ME);
  expect(phoneLogbookShelf.load()?.owner).toBe("me");
});

test("the logbook and its copy go with an account's data", () => {
  const doc = (name: string) => `file:///documents/${name}`;
  const kept = (owner: number): string[] =>
    [`logbook.${owner}.json`, `logbook.json.${owner}.copy`].map((name) => {
      files.set(doc(name), "{}");
      return doc(name);
    });
  kept(ME);
  const others = kept(OTHER);
  forgetPhoneDataOf(ME);
  const left = [...files.keys()].filter((uri) => uri.includes("logbook"));
  expect(left.sort()).toEqual([...others].sort());
});
