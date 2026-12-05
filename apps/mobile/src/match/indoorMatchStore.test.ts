import { ownerFile, setCurrentOwner } from "../account/currentOwner";
import type { IndoorMatch } from "./indoorMatch";
import {
  INDOOR_MATCH_FILE,
  isIndoorMatch,
  loadIndoorMatch,
  saveIndoorMatch,
} from "./indoorMatchStore";
import { newMatch } from "./matchState";

// The match indoors under way, in a file of the account (TASK-552 part
// B6b, ADR-0446).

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
    move(to: { uri: string }): void {
      files.set(to.uri, files.get(this.uri) ?? "");
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const T0 = Date.UTC(2026, 11, 4, 19, 0);
const indoor: IndoorMatch = {
  key: "k1",
  match: { ...newMatch("football", T0), sport: "football" },
};

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
});

test("kept and read again, as an app opened again", () => {
  setCurrentOwner(7);
  expect(saveIndoorMatch(indoor)).toBe(true);
  expect(loadIndoorMatch()).toEqual(indoor);
  expect(saveIndoorMatch(null)).toBe(true);
  expect(loadIndoorMatch()).toBeNull();
});

test("another account signing in does not find it", () => {
  setCurrentOwner(7);
  saveIndoorMatch(indoor);
  setCurrentOwner(8);
  expect(loadIndoorMatch()).toBeNull();
  setCurrentOwner(7);
  expect(loadIndoorMatch()).toEqual(indoor);
});

test("written through a copy: a file cut short gives way to it", () => {
  setCurrentOwner(7);
  saveIndoorMatch(indoor);
  const mine = `file:///documents/${ownerFile(INDOOR_MATCH_FILE, 7)}`;
  expect(files.has(mine)).toBe(true);
  files.set(mine, "{");
  expect(loadIndoorMatch()).toEqual(indoor);
});

test("only a match of football or five-a-side with its key reads as one", () => {
  expect(isIndoorMatch(indoor)).toBe(true);
  expect(isIndoorMatch({ ...indoor, key: "" })).toBe(false);
  expect(
    isIndoorMatch({ key: "k", match: { ...newMatch("basketball" as never, T0) } }),
  ).toBe(false);
  expect(isIndoorMatch({ key: "k", match: { sport: "football" } })).toBe(false);
  expect(isIndoorMatch(null)).toBe(false);
});
