import { File, Paths } from "expo-file-system";

import { COPY_SUFFIX } from "./keptList";
import { keptDocument, keptValue } from "./keptValue";

// The phone's documents folder, in memory; a write can be made to fail
// after the file was emptied, as a full phone or an app closed by iOS does.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const failing = new Set<string>();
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
      if (failing.has(this.uri)) {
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
  return { File, files, failing, Paths: { document: { uri: "file:///documents/" } } };
});

const { files, failing } = jest.requireMock<{
  files: Map<string, string>;
  failing: Set<string>;
}>("expo-file-system");

const NAME = "history.json";
const URI = `file:///documents/${NAME}`;
const COPY_URI = `${URI}${COPY_SUFFIX}`;

const history = { entries: [{ day: "2026-12-01", kg: 70 }], every: 2 };
const longer = {
  entries: [
    { day: "2026-12-01", kg: 70 },
    { day: "2026-12-05", kg: 69.5 },
  ],
  every: 2,
};

const kept = keptDocument(NAME);

beforeEach(() => {
  files.clear();
  failing.clear();
});

test("a value written is the value read", () => {
  expect(kept.load()).toBeNull();
  expect(kept.save(history)).toBe(true);
  expect(kept.load()).toEqual(history);
  expect(JSON.parse(files.get(URI) ?? "")).toEqual(history);
  expect(JSON.parse(files.get(COPY_URI) ?? "")).toEqual(history);
});

test("a write cut short after the file was emptied loses nothing", () => {
  expect(kept.save(history)).toBe(true);
  // The phone is full: the file is emptied, and the write after fails.
  failing.add(URI);
  expect(kept.save(longer)).toBe(false);
  expect(files.get(URI)).toBe("");
  expect(kept.load()).toEqual(longer);
  // The next save, the phone free again, writes the whole value.
  failing.clear();
  expect(kept.save(longer)).toBe(true);
  expect(JSON.parse(files.get(URI) ?? "")).toEqual(longer);
});

test("a copy that could not be written leaves the file as it was", () => {
  expect(kept.save(history)).toBe(true);
  failing.add(COPY_URI);
  expect(kept.save(longer)).toBe(false);
  expect(kept.load()).toEqual(history);
});

test("a broken file gives way to its copy, and both broken to nothing", () => {
  expect(kept.save(history)).toBe(true);
  files.set(URI, '{"entries": [');
  expect(kept.load()).toEqual(history);
  files.set(COPY_URI, "{");
  expect(kept.load()).toBeNull();
});

test("a file missing beside its copy, a first save cut short, reads the copy", () => {
  files.set(COPY_URI, JSON.stringify(history));
  expect(kept.load()).toEqual(history);
});

test("a file written before the copy existed is read as it is", () => {
  files.set(URI, JSON.stringify(history));
  expect(kept.load()).toEqual(history);
  expect(files.has(COPY_URI)).toBe(false);
});

test("null removes the file and its copy, the copy first", () => {
  expect(kept.save(history)).toBe(true);
  expect(kept.save(null)).toBe(true);
  expect(files.size).toBe(0);
  expect(kept.load()).toBeNull();
});

test("a removal cut short after the copy leaves the value of before", () => {
  expect(kept.save(history)).toBe(true);
  // Only the copy went: the file still has the whole value.
  files.delete(COPY_URI);
  expect(kept.load()).toEqual(history);
});

test("the files are asked again at each use, so an account's file follows the account", () => {
  let who = 1;
  const own = keptValue(
    () => new File(Paths.document, `body.${who}.json`),
    () => new File(Paths.document, `body.${who}.json${COPY_SUFFIX}`),
  );
  expect(own.save({ kg: 70 })).toBe(true);
  who = 2;
  expect(own.load()).toBeNull();
  expect(own.save({ kg: 80 })).toBe(true);
  who = 1;
  expect(own.load()).toEqual({ kg: 70 });
});

test("a phone with no documents folder reads nothing and writes nothing, without throwing", () => {
  const mocked = jest.requireMock<{ Paths: { document?: { uri: string } } }>(
    "expo-file-system",
  );
  const folder = mocked.Paths.document;
  delete mocked.Paths.document;
  try {
    expect(kept.load()).toBeNull();
    expect(kept.save(history)).toBe(false);
  } finally {
    mocked.Paths.document = folder;
  }
});
