import { loadSettings } from "./nutritionStore";
import { forgetNutrition, writeDayKind, writeTarget } from "./useNutrition";

// The writers of TASK-647 («On training days»). The phone's documents
// folder, in memory, as in useNutrition.test.ts.

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const state = { reads: 0 };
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
      state.reads += 1;
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files, state };
});

const disk = jest.requireMock<{
  files: Map<string, string>;
  state: { reads: number };
}>("expo-file-system");

afterEach(() => {
  disk.files.clear();
  disk.state.reads = 0;
  forgetNutrition();
});

const NOW = new Date(2026, 11, 22, 9, 30);

test("the number for training days is kept beside the target", () => {
  expect(writeTarget(2000, false, 2400)).toBe(true);
  expect(loadSettings()).toMatchObject({ target: 2000, trainingTarget: 2400 });
});

test("a target written without it leaves it as it is", () => {
  writeTarget(2000, false, 2400);
  expect(writeTarget(2100)).toBe(true);
  expect(loadSettings()).toMatchObject({ target: 2100, trainingTarget: 2400 });
  expect(writeTarget(1900, true)).toBe(true);
  expect(loadSettings()).toMatchObject({
    target: 1900,
    targetFromEstimate: true,
    trainingTarget: 2400,
  });
});

test("null takes it away, and the target stays", () => {
  writeTarget(2000, false, 2400);
  expect(writeTarget(2000, false, null)).toBe(true);
  expect(loadSettings()).toMatchObject({ target: 2000, trainingTarget: null });
});

test("«Remove target» takes both away", () => {
  writeTarget(2000, false, 2400);
  expect(writeTarget(null)).toBe(true);
  expect(loadSettings()).toMatchObject({ target: null, trainingTarget: null });
});

test("no number for training days without a target", () => {
  expect(writeTarget(null, false, 2400)).toBe(true);
  expect(loadSettings().trainingTarget).toBeNull();
});

test("a number for training days that is no target changes nothing", () => {
  writeTarget(2000, false, 2400);
  expect(writeTarget(2100, false, 0)).toBe(false);
  expect(writeTarget(2100, false, Number.NaN)).toBe(false);
  expect(loadSettings()).toMatchObject({ target: 2000, trainingTarget: 2400 });
});

test("a tap marks the day, and a tap back to the rule takes the mark away", () => {
  expect(writeDayKind("2026-12-22", "training", "rest", NOW)).toBe(true);
  expect(loadSettings().dayKinds).toEqual({ "2026-12-22": "training" });
  expect(writeDayKind("2026-12-21", "rest", "training", NOW)).toBe(true);
  expect(writeDayKind("2026-12-22", "rest", "rest", NOW)).toBe(true);
  expect(loadSettings().dayKinds).toEqual({ "2026-12-21": "rest" });
});

test("a day to come is not marked", () => {
  expect(writeDayKind("2026-12-23", "training", "rest", NOW)).toBe(false);
  expect(loadSettings().dayKinds).toEqual({});
});

test("the marks stay when the target changes", () => {
  writeDayKind("2026-12-22", "training", "rest", NOW);
  writeTarget(2000, false, 2400);
  writeTarget(null);
  expect(loadSettings().dayKinds).toEqual({ "2026-12-22": "training" });
});
