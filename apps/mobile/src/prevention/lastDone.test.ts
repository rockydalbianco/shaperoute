/**
 * When a zone was last done (TASK-634 part B): kept only on this phone,
 * for the account signed in.
 */
import { setCurrentOwner } from "../account/currentOwner";
import {
  forgetLastDone,
  lastDone,
  lastDoneFrom,
  PREVENTION_DONE_FILE,
  saveDone,
} from "./lastDone";

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetLastDone();
});

test("a file that does not read gives no time", () => {
  expect(lastDoneFrom(null)).toEqual({});
  expect(lastDoneFrom([1])).toEqual({});
  expect(lastDoneFrom({ knee: "yesterday", elbow: 5, hip: 12 })).toEqual({ hip: 12 });
});

test("a zone done is kept, and read again after the app closes", () => {
  expect(lastDone()).toEqual({});
  saveDone("shoulder", 1000);
  saveDone("hip", 2000);
  saveDone("shoulder", 3000);
  expect(lastDone()).toEqual({ shoulder: 3000, hip: 2000 });
  forgetLastDone();
  expect(lastDone()).toEqual({ shoulder: 3000, hip: 2000 });
  expect([...files.keys()].some((path) => path.includes(PREVENTION_DONE_FILE))).toBe(
    true,
  );
});

test("another account on the same phone sees none of it", () => {
  setCurrentOwner("a");
  saveDone("knee", 5000);
  setCurrentOwner("b");
  expect(lastDone()).toEqual({});
  setCurrentOwner("a");
  expect(lastDone()).toEqual({ knee: 5000 });
});
