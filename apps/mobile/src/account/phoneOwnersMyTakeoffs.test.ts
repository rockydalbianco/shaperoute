import session from "@shaperoute/shared-types/fixtures/session.json";

import {
  forgetMyTakeoffs,
  MY_TAKEOFFS_FILE,
  myTakeoffs,
  pressStar,
} from "../takeoffs/myTakeoffs";
import { setCurrentOwner } from "./currentOwner";
import { forgetPhoneDataOf } from "./phoneOwners";

// «My takeoffs» kept on the phone (TASK-639, the user's «Sì, solo
// telefono»): each account reads its own, and they go with the account's
// data, their copy too.

jest.mock("expo-secure-store", () =>
  jest.requireActual<typeof import("./testing")>("./testing").memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const ME = session.user.id;
const OTHER = ME + 1;
const PANAROTTA = { id: 11, name: "Panarotta", lat: 46.04, lon: 11.31 };

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetMyTakeoffs();
});

afterAll(() => {
  setCurrentOwner(null);
});

test("each account reads its own takeoffs", () => {
  expect(MY_TAKEOFFS_FILE).toBe("my-takeoffs.json");
  setCurrentOwner(ME);
  expect(pressStar(PANAROTTA)).toBe("added");
  setCurrentOwner(OTHER);
  expect(myTakeoffs()).toEqual([]);
  setCurrentOwner(ME);
  expect(myTakeoffs()).toEqual([PANAROTTA]);
});

test("the takeoffs and their copy go with an account's data", () => {
  const doc = (name: string) => `file:///documents/${name}`;
  const kept = (owner: number): string[] =>
    [`my-takeoffs.${owner}.json`, `my-takeoffs.json.${owner}.copy`].map((name) => {
      files.set(doc(name), "[]");
      return doc(name);
    });
  kept(ME);
  const others = kept(OTHER);
  forgetPhoneDataOf(ME);
  const left = [...files.keys()].filter((uri) => uri.includes("my-takeoffs"));
  expect(left.sort()).toEqual([...others].sort());
});
