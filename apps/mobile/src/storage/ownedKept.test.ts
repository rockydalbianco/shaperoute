import { setCurrentOwner } from "../account/currentOwner";
import { ownedKept } from "./ownedKept";

// The phone's documents folder, in memory; a write can be made to fail
// after the file was emptied, as a full phone or an app closed by iOS does.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const failingWrites = new Set<string>();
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
      if (failingWrites.has(this.uri)) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return {
    File,
    files,
    failingWrites,
    Paths: { document: { uri: "file:///documents/" } },
  };
});

const disk = jest.requireMock<{
  files: Map<string, string>;
  failingWrites: Set<string>;
}>("expo-file-system");

const doc = (name: string) => `file:///documents/${name}`;
const kept = ownedKept("notes.json");

beforeEach(() => {
  disk.files.clear();
  disk.failingWrites.clear();
  setCurrentOwner(null);
});

test("each account has its own value; nobody signed in has the phone's", () => {
  expect(kept.save({ who: "nobody" })).toBe(true);
  setCurrentOwner(11);
  expect(kept.save({ who: "A" })).toBe(true);
  setCurrentOwner(22);
  expect(kept.save({ who: "B" })).toBe(true);
  setCurrentOwner(11);
  expect(kept.load()).toEqual({ who: "A" });
  expect(disk.files.has(doc("notes.11.json"))).toBe(true);
  expect(disk.files.has(doc("notes.json.11.copy"))).toBe(true);
});

test("a file kept before accounts goes to the first account with its copy", () => {
  disk.files.set(doc("notes.json"), JSON.stringify({ k: 1 }));
  disk.files.set(doc("notes.json.copy"), JSON.stringify({ k: 1 }));
  setCurrentOwner(11);
  // Read only, nothing saved: the copy moves all the same.
  expect(kept.load()).toEqual({ k: 1 });
  expect(disk.files.has(doc("notes.json"))).toBe(false);
  expect(disk.files.has(doc("notes.json.copy"))).toBe(false);
  // The next account finds nothing of the first one's.
  setCurrentOwner(22);
  expect(kept.load()).toBeNull();
  setCurrentOwner(11);
  expect(kept.load()).toEqual({ k: 1 });
});

test("a phone's file emptied by a write cut short goes to the account with the copy that has it", () => {
  disk.files.set(doc("notes.json"), "");
  disk.files.set(doc("notes.json.copy"), JSON.stringify({ k: 2 }));
  setCurrentOwner(11);
  expect(kept.load()).toEqual({ k: 2 });
});

test("an account's save cut short after the file was emptied loses nothing", () => {
  setCurrentOwner(11);
  expect(kept.save({ k: 1 })).toBe(true);
  disk.failingWrites.add(doc("notes.11.json"));
  expect(kept.save({ k: 2 })).toBe(false);
  expect(disk.files.get(doc("notes.11.json"))).toBe("");
  expect(kept.load()).toEqual({ k: 2 });
});

test("null removes the account's file and copy, not another's", () => {
  setCurrentOwner(11);
  kept.save({ k: 1 });
  setCurrentOwner(22);
  kept.save({ k: 2 });
  expect(kept.save(null)).toBe(true);
  expect(kept.load()).toBeNull();
  setCurrentOwner(11);
  expect(kept.load()).toEqual({ k: 1 });
});
