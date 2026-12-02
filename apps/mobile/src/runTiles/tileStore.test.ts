import {
  forgetTileLayouts,
  loadTileLayout,
  RUN_TILES_FILE,
  saveTileLayout,
} from "./tileStore";
import { defaultLayout, moveTile, setTheme, type TileSport } from "./tiles";

// The tiles kept on the phone, one layout per sport (TASK-528).

// The phone's documents folder, in memory.
const mockFiles = new Map<string, string>();
jest.mock("expo-file-system", () => {
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return mockFiles.has(this.uri);
    }
    create(): void {
      mockFiles.set(this.uri, "");
    }
    write(text: string): void {
      mockFiles.set(this.uri, text);
    }
    textSync(): string {
      return mockFiles.get(this.uri) ?? "";
    }
    delete(): void {
      mockFiles.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///docs/" } } };
});

const RUN: TileSport = { paddle: false, swim: false, energy: true };

beforeEach(() => {
  mockFiles.clear();
  forgetTileLayouts();
});

test("a sport never set has its page untouched", () => {
  expect(loadTileLayout("run", RUN)).toEqual(defaultLayout(RUN));
});

test("each sport keeps its own layout, read again after the app is closed", () => {
  const run = setTheme(moveTile(defaultLayout(RUN), 4, 0), "sunset");
  expect(saveTileLayout("run", run)).toBe(true);
  expect(saveTileLayout("bike", setTheme(defaultLayout(RUN), "mono"))).toBe(true);
  expect(mockFiles.has(`file:///docs/${RUN_TILES_FILE}`)).toBe(true);

  forgetTileLayouts();
  expect(loadTileLayout("run", RUN)).toEqual(run);
  expect(loadTileLayout("bike", RUN).theme).toBe("mono");
  expect(loadTileLayout("walk", RUN)).toEqual(defaultLayout(RUN));
});

test("a broken file gives the page untouched", () => {
  mockFiles.set(`file:///docs/${RUN_TILES_FILE}`, "{not json");
  expect(loadTileLayout("run", RUN)).toEqual(defaultLayout(RUN));
});
