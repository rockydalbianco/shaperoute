import { loadSport, recordedAs, SPORT_FILE } from "../settings/sport";
import { GONE_SPORT_FILE } from "./goneSport";

// The public app: for routes only.
jest.mock("./routesOnly", () => ({ ROUTES_ONLY: true }));
// The phone's documents folder, in memory.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const state = { full: false };
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      if (state.full) {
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

const { files, state } = jest.requireMock<{
  files: Map<string, string>;
  state: { full: boolean };
}>("expo-file-system");
const SPORT = `file:///documents/${SPORT_FILE}`;
const GONE = `file:///documents/${GONE_SPORT_FILE}`;
const UPDATED = Date.UTC(2026, 11, 28, 9);

function chosen(sport: string) {
  files.set(SPORT, JSON.stringify({ sport }));
}

/** A recording begun `minutes` after the update (before it, when negative). */
function begun(minutes: number) {
  return { track: { fixes: [{ timeMs: UPDATED + minutes * 60_000 }] } };
}

beforeEach(() => {
  files.clear();
  state.full = false;
  jest.spyOn(Date, "now").mockReturnValue(UPDATED);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("«Ski» of before the update is «Run» from the first opening, in the file too", () => {
  chosen("ski");
  expect(loadSport()).toBe("run");
  expect(JSON.parse(files.get(SPORT) ?? "")).toEqual({ sport: "run" });
});

test("a run made after the update is a run, whatever was chosen before", () => {
  for (const gone of ["ski", "gym", "tennis", "hike"]) {
    files.clear();
    chosen(gone);
    loadSport();
    expect(recordedAs(begun(5))).toBeUndefined();
    expect(loadSport()).toBe("run");
  }
});

test("a day of skiing left open by the update ends as a day of skiing", () => {
  chosen("ski");
  loadSport();
  expect(recordedAs(begun(-90))).toBe("skiing");
  // After signing out and in, or with a workout of the watch saved meanwhile:
  // nothing of it is in the setting, so nothing can take it away.
  expect(loadSport()).toBe("run");
  expect(recordedAs(begun(-90))).toBe("skiing");
});

test("the first to ask is the recording: its sport is kept all the same", () => {
  // At the first opening after the update nothing has read the setting yet.
  chosen("hike");
  const route = [
    [46, 11],
    [46.1, 11],
  ];
  expect(recordedAs({ ...begun(-90), route })).toBe("hiking");
  expect(loadSport()).toBe("run");
});

test("a sport chosen after the recording does not become its sport", () => {
  const route = [
    [46, 11],
    [46.1, 11],
  ];
  // A track is no workout at the gym; a route is followed by no match.
  chosen("gym");
  expect(recordedAs(begun(-90))).toBeUndefined();
  files.clear();
  chosen("tennis");
  expect(recordedAs({ ...begun(-90), route })).toBeUndefined();
  expect(recordedAs({ ...begun(-90), route: [] })).toBe("tennis");
});

test("a sport that stays is left as it is, and nothing is kept for it", () => {
  chosen("bike");
  expect(loadSport()).toBe("bike");
  expect(files.has(GONE)).toBe(false);
  expect(recordedAs(begun(-90))).toBeUndefined();
});

test("a recording without a position, or none, has no sport of its own", () => {
  chosen("ski");
  loadSport();
  expect(recordedAs(null)).toBeUndefined();
  expect(recordedAs({ track: { fixes: [] } })).toBeUndefined();
});

test("a phone that will not write tries again, and still opens on «Run»", () => {
  chosen("ski");
  state.full = true;
  expect(loadSport()).toBe("run");
  expect(JSON.parse(files.get(SPORT) ?? "")).toEqual({ sport: "ski" });
  state.full = false;
  loadSport();
  expect(recordedAs(begun(-1))).toBe("skiing");
});
