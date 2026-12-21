import { act, renderHook } from "@testing-library/react-native";

import {
  INDOOR_CHOICE_FILE,
  loadIndoorChoice,
  OUTDOORS,
  saveIndoor,
  useIndoorChoice,
} from "./indoorChoice";

// «Indoors» remembered, one for each sport (TASK-552 part B6b, «SI
// INTERRUTTORE»).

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

beforeEach(() => {
  files.clear();
});

test("outdoors the first time", () => {
  expect(loadIndoorChoice()).toEqual(OUTDOORS);
});

test("each sport remembers its own", () => {
  saveIndoor("futsal", true);
  expect(loadIndoorChoice()).toEqual({ football: false, futsal: true });
  saveIndoor("football", true);
  saveIndoor("futsal", false);
  expect(loadIndoorChoice()).toEqual({ football: true, futsal: false });
});

test("a file that does not read is outdoors", () => {
  files.set(`file:///documents/${INDOOR_CHOICE_FILE}`, '{"futsal":"yes"}');
  expect(loadIndoorChoice()).toEqual(OUTDOORS);
});

test("the sheet follows a change at once", async () => {
  const { result } = await renderHook(() => useIndoorChoice("futsal"));
  expect(result.current).toBe(false);
  await act(async () => {
    saveIndoor("futsal", true);
  });
  expect(result.current).toBe(true);
});
