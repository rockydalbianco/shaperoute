import { EMPTY_STORE, readStore } from "./calendarStore";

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
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

// TASK-635 (ADR-0482): the account's own file about its calendar.

test("no file, or a broken one, is a calendar never turned on", () => {
  for (const broken of [null, undefined, 3, "x", []]) {
    expect(readStore(broken)).toEqual({ ...EMPTY_STORE, events: {} });
  }
});

test("what was kept is read back, and what is not an event is left out", () => {
  const kept = {
    on: true,
    calendarId: "c1",
    sinceMs: 1000,
    history: true,
    events: { "done:a": { id: "e1", sig: "s" }, bad: { id: 3 }, worse: null },
  };
  expect(readStore(kept)).toEqual({
    on: true,
    calendarId: "c1",
    sinceMs: 1000,
    history: true,
    events: { "done:a": { id: "e1", sig: "s" } },
  });
});

test("odd values fall back", () => {
  expect(readStore({ on: "yes", calendarId: 7, sinceMs: "now", history: 1 })).toEqual({
    ...EMPTY_STORE,
    events: {},
  });
});
