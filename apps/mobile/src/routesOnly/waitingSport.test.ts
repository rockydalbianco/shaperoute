import { loadRun } from "../navigation/trackStore";
import { loadSport, SPORT_FILE } from "../settings/sport";

// The public app: for routes only.
jest.mock("./routesOnly", () => ({ ROUTES_ONLY: true }));
jest.mock("../navigation/trackStore", () => ({ loadRun: jest.fn(() => null) }));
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
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const recording = jest.mocked(loadRun);

function chosen(sport: string) {
  files.set(`file:///documents/${SPORT_FILE}`, JSON.stringify({ sport }));
}

beforeEach(() => {
  files.clear();
  recording.mockReturnValue(null);
});

test("a day of skiing left open by the update is still a day of skiing", () => {
  chosen("ski");
  recording.mockReturnValue({} as ReturnType<typeof loadRun>);
  expect(loadSport()).toBe("ski");
});

test("with nothing left to save, a sport gone reads as «Run»", () => {
  chosen("ski");
  expect(loadSport()).toBe("run");
  chosen("gym");
  expect(loadSport()).toBe("run");
});

test("a sport that stays is read as chosen, and an unknown one as «Run»", () => {
  chosen("bike");
  expect(loadSport()).toBe("bike");
  chosen("curling");
  recording.mockReturnValue({} as ReturnType<typeof loadRun>);
  expect(loadSport()).toBe("run");
});
