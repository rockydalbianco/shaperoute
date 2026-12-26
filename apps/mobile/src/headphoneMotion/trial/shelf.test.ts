import { memoryShelf, phoneTrialShelf, TRIAL_FOLDER } from "./shelf";

// Where the trial keeps its recordings (TASK-627).

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const folders = new Set<string>();
  let broken = false;
  const check = () => {
    if (broken) {
      throw new Error("the phone refuses");
    }
  };
  class Directory {
    uri: string;
    constructor(parent: { uri: string }, name: string) {
      this.uri = `${parent.uri}${name}/`;
    }
    get exists(): boolean {
      check();
      return folders.has(this.uri);
    }
    create(): void {
      check();
      folders.add(this.uri);
    }
    list(): { name: string }[] {
      check();
      return [...files.keys()]
        .filter((uri) => uri.startsWith(this.uri))
        .map((uri) => ({ name: uri.slice(this.uri.length) }));
    }
  }
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      check();
      return files.has(this.uri);
    }
    create(): void {
      check();
      files.set(this.uri, "");
    }
    write(text: string): void {
      check();
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      check();
      files.delete(this.uri);
    }
  }
  return {
    Directory,
    File,
    Paths: { cache: { uri: "file:///cache/" } },
    __files: files,
    __break: (now: boolean) => {
      broken = now;
    },
  };
});

const phone = jest.requireMock<{
  __files: Map<string, string>;
  __break: (now: boolean) => void;
}>("expo-file-system");

afterEach(() => {
  phone.__break(false);
  phone.__files.clear();
});

const FIRST = "airpods-ski-boot-20261226-101500.csv";
const SECOND = "airpods-run-ear-20261226-180000.csv";

test("nothing kept yet: an empty list, nothing to read", () => {
  expect(phoneTrialShelf.list()).toEqual([]);
  expect(phoneTrialShelf.read(FIRST)).toBeNull();
});

test("kept in the cache's own folder, listed newest first, read back, removed", () => {
  expect(phoneTrialShelf.write(FIRST, "one")).toBe(true);
  expect(phoneTrialShelf.write(SECOND, "two")).toBe(true);
  expect([...phone.__files.keys()]).toEqual([
    `file:///cache/${TRIAL_FOLDER}/${FIRST}`,
    `file:///cache/${TRIAL_FOLDER}/${SECOND}`,
  ]);
  expect(phoneTrialShelf.list()).toEqual([SECOND, FIRST]);
  expect(phoneTrialShelf.read(FIRST)).toBe("one");
  expect(phoneTrialShelf.uriOf(SECOND)).toBe(`file:///cache/${TRIAL_FOLDER}/${SECOND}`);
  phoneTrialShelf.remove(FIRST);
  expect(phoneTrialShelf.list()).toEqual([SECOND]);
  // A second time is nothing.
  phoneTrialShelf.remove(FIRST);
});

test("other files in the folder are not recordings", () => {
  phoneTrialShelf.write(FIRST, "one");
  phone.__files.set(`file:///cache/${TRIAL_FOLDER}/.DS_Store`, "");
  expect(phoneTrialShelf.list()).toEqual([FIRST]);
});

test("a phone that refuses: nothing kept, nothing thrown", () => {
  phoneTrialShelf.write(FIRST, "one");
  phone.__break(true);
  expect(phoneTrialShelf.write(SECOND, "two")).toBe(false);
  expect(phoneTrialShelf.list()).toEqual([]);
  expect(phoneTrialShelf.read(FIRST)).toBeNull();
  phoneTrialShelf.remove(FIRST);
});

test("the shelf in memory keeps and refuses as told", () => {
  const shelf = memoryShelf();
  expect(shelf.write(FIRST, "one")).toBe(true);
  expect(shelf.write(SECOND, "two")).toBe(true);
  expect(shelf.list()).toEqual([SECOND, FIRST]);
  expect(shelf.read(SECOND)).toBe("two");
  expect(shelf.uriOf(FIRST)).toBe(`memory:///${TRIAL_FOLDER}/${FIRST}`);
  shelf.remove(SECOND);
  expect(shelf.list()).toEqual([FIRST]);
  expect(memoryShelf(true).write(FIRST, "one")).toBe(false);
});
