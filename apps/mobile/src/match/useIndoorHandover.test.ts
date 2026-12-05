import { act, renderHook } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import {
  endIndoorMatch,
  forgetHeldIndoorMatch,
  startIndoorMatch,
} from "./useIndoorMatch";
import { useIndoorHandover } from "./useIndoorHandover";

// The recording of a match is let go once, when a match indoors begins
// (TASK-552 part B6b), never for one found when the app opens.

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const SETUP = { format: null, team: null, opponent: null, position: null };

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
  forgetHeldIndoorMatch();
});

test("a start while the app is open is told once", async () => {
  const onStart = jest.fn();
  const { rerender } = await renderHook(() => useIndoorHandover(onStart));
  expect(onStart).not.toHaveBeenCalled();
  await act(async () => {
    startIndoorMatch("futsal", SETUP, Date.now());
  });
  expect(onStart).toHaveBeenCalledTimes(1);
  await rerender({});
  expect(onStart).toHaveBeenCalledTimes(1);
  await act(async () => {
    endIndoorMatch();
  });
  expect(onStart).toHaveBeenCalledTimes(1);
});

test("a match found when the app opens is not a start", async () => {
  startIndoorMatch("futsal", SETUP, Date.now());
  forgetHeldIndoorMatch();
  const onStart = jest.fn();
  await renderHook(() => useIndoorHandover(onStart));
  expect(onStart).not.toHaveBeenCalled();
});
