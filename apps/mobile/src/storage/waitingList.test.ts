import { type Waiting, waitingList } from "./waitingList";

// TASK-572 (ADR-0449): the one file of what a sport saved and the API does
// not have yet, for the gym, the pool and stretching.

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

type Item = Waiting & { note: string };

function isItem(value: unknown): value is Item {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.owner === "number" &&
    typeof item.key === "string" &&
    typeof item.note === "string"
  );
}

const MAX = 3;
const list = waitingList("test-outbox.json", isItem, MAX);
const NO = { code: "invalid_request", message: "no" };

beforeEach(() => {
  files.clear();
});

test("an item is kept once for its key and account", () => {
  expect(list.keep({ owner: 1, key: "a", note: "first" })).toBe("kept");
  expect(list.keep({ owner: 1, key: "a", note: "again" })).toBe("kept");
  expect(list.keep({ owner: 2, key: "a", note: "other" })).toBe("kept");
  expect(list.load().map((item) => item.note)).toEqual(["first", "other"]);
});

test("each account holds at most the given number to send", () => {
  for (let i = 0; i < MAX; i += 1) {
    expect(list.keep({ owner: 1, key: `k${i}`, note: "" })).toBe("kept");
  }
  expect(list.keep({ owner: 1, key: "more", note: "" })).toBe("full");
  // Another account's list is its own.
  expect(list.keep({ owner: 2, key: "more", note: "" })).toBe("kept");
});

test("a refused item is not sent again and does not count toward the most", () => {
  for (let i = 0; i < MAX; i += 1) {
    list.keep({ owner: 1, key: `k${i}`, note: "" });
  }
  list.refuse(1, "k0", NO);
  expect(list.toSend(1).map((item) => item.key)).toEqual(["k1", "k2"]);
  // The refused one stays on the phone, and a new one has its place.
  expect(list.keep({ owner: 1, key: "new", note: "" })).toBe("kept");
  expect(list.keep({ owner: 1, key: "full", note: "" })).toBe("full");
  expect(list.load().find((item) => item.key === "k0")?.refused).toEqual(NO);
});

test("twenty refusals never keep a new item out", () => {
  for (let i = 0; i < 20; i += 1) {
    expect(list.keep({ owner: 1, key: `r${i}`, note: "" })).toBe("kept");
    list.refuse(1, `r${i}`, NO);
  }
  expect(list.keep({ owner: 1, key: "new", note: "" })).toBe("kept");
  expect(list.toSend(1).map((item) => item.key)).toEqual(["new"]);
  expect(list.load()).toHaveLength(21);
});

test("refusing marks only that item of that account", () => {
  list.keep({ owner: 1, key: "a", note: "" });
  list.keep({ owner: 2, key: "a", note: "" });
  list.refuse(1, "a", NO);
  expect(list.toSend(1)).toEqual([]);
  expect(list.toSend(2).map((item) => item.owner)).toEqual([2]);
});

test("stop takes one item out, forgetOf one account's", () => {
  list.keep({ owner: 1, key: "a", note: "" });
  list.keep({ owner: 1, key: "b", note: "" });
  list.keep({ owner: 2, key: "c", note: "" });
  list.stop(1, "a");
  expect(list.load().map((item) => item.key)).toEqual(["b", "c"]);
  list.stop(1, "missing");
  expect(list.load()).toHaveLength(2);
  list.forgetOf(1);
  expect(list.load().map((item) => item.key)).toEqual(["c"]);
});

test("to send is the oldest first, without the refused", () => {
  list.keep({ owner: 1, key: "a", note: "" });
  list.keep({ owner: 1, key: "b", note: "" });
  list.keep({ owner: 1, key: "c", note: "" });
  list.refuse(1, "b", NO);
  expect(list.toSend(1).map((item) => item.key)).toEqual(["a", "c"]);
});
