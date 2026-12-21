import {
  loadTicks,
  mondayOf,
  saveTicks,
  SHOPPING_TICKS_FILE,
  ticksDocument,
  ticksFrom,
  toggled,
} from "./shoppingTicks";

// The ticks of the shopping list (TASK-637): on the phone, until Monday.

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
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

beforeEach(() => {
  disk.files.clear();
});

// 2026-12-21 is a Monday.
test("the Monday of a day's week", () => {
  expect(mondayOf("2026-12-21")).toBe("2026-12-21");
  expect(mondayOf("2026-12-24")).toBe("2026-12-21");
  expect(mondayOf("2026-12-27")).toBe("2026-12-21");
  expect(mondayOf("2026-12-28")).toBe("2026-12-28");
});

test("ticks of this week read; of another week, or broken, they are none", () => {
  const data = { week: "2026-12-21", keys: ["usda-1", "own-2", 7] };
  expect([...ticksFrom(data, "2026-12-27")]).toEqual(["usda-1", "own-2"]);
  expect(ticksFrom(data, "2026-12-28").size).toBe(0);
  expect(ticksFrom(data, "2026-12-20").size).toBe(0);
  expect(ticksFrom(null, "2026-12-21").size).toBe(0);
  expect(ticksFrom({ week: "2026-12-21", keys: "usda-1" }, "2026-12-21").size).toBe(0);
});

test("a touch ticks a food, a second one unticks it", () => {
  const once = toggled(new Set(), "usda-1");
  expect([...once]).toEqual(["usda-1"]);
  expect([...toggled(once, "usda-1")]).toEqual([]);
});

test("the file keeps the Monday and the keys", () => {
  expect(ticksDocument(new Set(["b", "a"]), "2026-12-23")).toEqual({
    week: "2026-12-21",
    keys: ["a", "b"],
  });
});

test("saved ticks read back the same week and are gone on Monday", () => {
  expect(saveTicks(new Set(["usda-1"]), "2026-12-22")).toBe(true);
  expect(disk.files.has(`file:///documents/${SHOPPING_TICKS_FILE}`)).toBe(true);
  expect([...loadTicks("2026-12-26")]).toEqual(["usda-1"]);
  expect(loadTicks("2026-12-28").size).toBe(0);
});
