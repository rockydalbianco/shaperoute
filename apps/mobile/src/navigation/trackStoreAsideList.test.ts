/**
 * The runs set aside for an account (TASK-507) are found from one list of
 * the documents folder (TASK-536 part B1): asking each of the 100 names on
 * its own held the app's first render for ~0.5 s, three reads of the run
 * file at the opening. Which run comes back, and where another account's
 * goes, is as before: the lowest number, nothing written over.
 */
import { setCurrentOwner } from "../account/currentOwner";
import { interruptedRun, loadRun, pendingRun, RUN_FILE } from "./trackStore";
import { pendingFreeRun } from "./freeRun";

// The phone's documents folder, in memory, with what the app asks of it
// counted: one name at a time (`exists`) or the whole folder (`list`).
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const asked = { exists: 0, made: 0, list: 0, listFails: false };
  const ROOT = "file:///documents/";
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
      asked.made += 1;
    }
    get exists(): boolean {
      asked.exists += 1;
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
  class Directory {
    uri: string;
    constructor(directory: { uri: string }) {
      this.uri = directory.uri;
    }
    list(): { name: string }[] {
      asked.list += 1;
      if (asked.listFails) {
        throw new Error("the phone refuses");
      }
      return [...files.keys()]
        .filter((uri) => uri.startsWith(this.uri))
        .map((uri) => ({ name: uri.slice(this.uri.length) }));
    }
  }
  return { Directory, File, Paths: { document: { uri: ROOT } }, files, asked };
});

const disk = jest.requireMock<{
  files: Map<string, string>;
  asked: { exists: number; made: number; list: number; listFails: boolean };
}>("expo-file-system");
const doc = (name: string) => `file:///documents/${name}`;

const A = 11;
const B = 22;
const NOW = Date.UTC(2026, 11, 5, 9, 0, 0);
/** With the list, a read asks only a few names: the run file and its
 * neighbours, never the 100 set-aside names one by one. */
const MAX_NAMES_ASKED_WITH_LIST = 20;

/** A stopped run of `owner` with `fixes` points, told apart by its first
 * point's latitude `mark`. */
function runText(owner: number, mark: number, fixes = 3): string {
  return JSON.stringify({
    version: 1,
    route: [],
    owner,
    track: {
      distanceM: 0,
      fixes: Array.from({ length: fixes }, (_, i) => ({
        point: [mark, 11 + i / 1000],
        timeMs: NOW + i * 1000,
        accuracyM: 5,
      })),
      pauses: [],
    },
    status: "stopped",
  });
}

function firstLat(): number | undefined {
  return loadRun()?.track.fixes[0]?.point[0];
}

beforeEach(() => {
  disk.files.clear();
  disk.asked.exists = 0;
  disk.asked.made = 0;
  disk.asked.list = 0;
  disk.asked.listFails = false;
  setCurrentOwner(null);
});

test("with the folder empty, the three reads of the opening ask one list each, not 100 names", () => {
  setCurrentOwner(A);
  // As MuW opens: a run to open again, one to score, one without a route.
  expect(interruptedRun(loadRun(), NOW)).toBeNull();
  expect(pendingRun()).toBeNull();
  expect(pendingFreeRun()).toBeNull();
  expect(disk.asked.list).toBe(3);
  expect(disk.asked.exists).toBeLessThan(MAX_NAMES_ASKED_WITH_LIST);
  // Nor a file made for each of them: making one asks the phone too.
  expect(disk.asked.made).toBeLessThan(MAX_NAMES_ASKED_WITH_LIST);
  expect(disk.files.size).toBe(0);
});

test("the lowest number of A's set aside comes back, the others stay where they are", () => {
  // Number 1 came back once already: 2 and 3 are left, and 5 after a gap.
  disk.files.set(doc("current-run.11-2.json"), runText(A, 2));
  disk.files.set(doc("current-run.11-3.json"), runText(A, 3));
  disk.files.set(doc("current-run.11-5.json"), runText(A, 5));
  // Another account's never comes to A.
  disk.files.set(doc("current-run.22.json"), runText(B, 22));
  setCurrentOwner(A);

  expect(firstLat()).toBe(2);
  expect(disk.files.has(doc("current-run.11-2.json"))).toBe(false);
  expect(disk.files.has(doc("current-run.11-3.json"))).toBe(true);
  expect(disk.files.has(doc("current-run.11-5.json"))).toBe(true);
  expect(disk.files.has(doc("current-run.22.json"))).toBe(true);
});

test("one comes back only into an empty slot: the run in the file stays", () => {
  disk.files.set(doc("current-run.11-2.json"), runText(A, 2));
  disk.files.set(doc(RUN_FILE), runText(A, 7));
  setCurrentOwner(A);

  expect(firstLat()).toBe(7);
  expect(disk.files.has(doc("current-run.11-2.json"))).toBe(true);
});

test("its journal comes back with it", () => {
  disk.files.set(doc("current-run.11-2.json"), runText(A, 2));
  disk.files.set(doc("current-run.11-2.journal"), "");
  setCurrentOwner(A);

  expect(firstLat()).toBe(2);
  expect(disk.files.has(doc("current-run.11-2.journal"))).toBe(false);
});

test("another account's run goes to its first free number: a journal alone keeps one taken", () => {
  disk.files.set(doc(RUN_FILE), runText(B, 9));
  disk.files.set(doc("current-run.22.json"), runText(B, 1));
  disk.files.set(doc("current-run.22-2.journal"), "");
  setCurrentOwner(A);

  // A sees nothing of B's run.
  expect(loadRun()).toBeNull();
  expect(disk.files.has(doc(RUN_FILE))).toBe(false);
  // B's first one is not written over, nor the journal of the second.
  expect(
    JSON.parse(disk.files.get(doc("current-run.22.json")) ?? "{}").track.fixes[0]
      .point[0],
  ).toBe(1);
  expect(disk.files.get(doc("current-run.22-2.journal"))).toBe("");
  expect(disk.files.has(doc("current-run.22-2.json"))).toBe(false);
  expect(
    JSON.parse(disk.files.get(doc("current-run.22-3.json")) ?? "{}").track.fixes[0]
      .point[0],
  ).toBe(9);

  // And B finds them again from the lowest number.
  setCurrentOwner(B);
  expect(firstLat()).toBe(1);
});

test("when the folder does not list, each name is asked as before, with the same result", () => {
  disk.asked.listFails = true;
  disk.files.set(doc("current-run.11-30.json"), runText(A, 30));
  disk.files.set(doc("current-run.11-31.json"), runText(A, 31));
  setCurrentOwner(A);

  expect(firstLat()).toBe(30);
  expect(disk.files.has(doc("current-run.11-31.json"))).toBe(true);
  // Names 1 to 30 asked one by one, as before part B1.
  expect(disk.asked.exists).toBeGreaterThan(MAX_NAMES_ASKED_WITH_LIST);
});
