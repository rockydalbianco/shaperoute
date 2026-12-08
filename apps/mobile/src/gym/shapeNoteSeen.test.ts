import { act, renderHook } from "@testing-library/react-native";

import {
  forgetShapeNoteSeen,
  markShapeNoteSeen,
  SHAPE_NOTE_FILE,
  shapeNoteSeen,
  useShapeNote,
} from "./shapeNoteSeen";

// TASK-600 part D (ADR-0466): the safety note of a plan with shapes, once
// on the phone, as the notice of the water (paddle/safetyNotice.ts).

// The phone's documents folder, in memory: what is written stays there for
// the next read, as after closing the app.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const state = { failing: false };
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      if (state.failing) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files, state };
});

const disk = jest.requireMock<{
  files: Map<string, string>;
  state: { failing: boolean };
}>("expo-file-system");
const NOTE_URI = `file:///documents/${SHAPE_NOTE_FILE}`;

beforeEach(() => {
  disk.files.clear();
  disk.state.failing = false;
  forgetShapeNoteSeen();
});

test("not read on a new phone; read, it stays read at the next opening", () => {
  expect(shapeNoteSeen()).toBe(false);
  markShapeNoteSeen();
  expect(disk.files.get(NOTE_URI)).toBe('{"seen":true}');
  forgetShapeNoteSeen();
  expect(shapeNoteSeen()).toBe(true);
});

test("a file that does not read is a note not read", () => {
  for (const text of ["", "not json", "null", "true", '{"seen":"yes"}', "{}"]) {
    disk.files.set(NOTE_URI, text);
    forgetShapeNoteSeen();
    expect(shapeNoteSeen()).toBe(false);
  }
});

test("a phone that cannot keep it: read until the app closes, then again", () => {
  disk.state.failing = true;
  markShapeNoteSeen();
  expect(shapeNoteSeen()).toBe(true);
  forgetShapeNoteSeen();
  expect(shapeNoteSeen()).toBe(false);
});

test("the hook: shown until «OK», then gone and kept", async () => {
  const { result } = await renderHook(() => useShapeNote());
  expect(result.current.shown).toBe(true);
  await act(async () => result.current.read());
  expect(result.current.shown).toBe(false);
  expect(disk.files.get(NOTE_URI)).toBe('{"seen":true}');
  const again = await renderHook(() => useShapeNote());
  expect(again.result.current.shown).toBe(false);
});
