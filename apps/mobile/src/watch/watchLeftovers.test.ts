import { readFileSync } from "fs";
import path from "path";

import { Platform } from "react-native";

import { receiveLeftovers } from "./watchLeftovers";
import {
  PHONE_WATCH_RUN_DOORS,
  pendingWatchRuns,
  receiveWatchFile,
  type WatchRunDoors,
} from "./watchRuns";

// The files of the Apple Watch left in the app's documents, received again
// at each opening (TASK-585, ADR-0455). No watch here: the folder is a list
// of files as the watch names them (PhoneLink.swift), the workouts from the
// watch's own fixtures.

let mockFolder: { exists: boolean; entries: unknown[] | Error } = {
  exists: true,
  entries: [],
};

jest.mock("expo-file-system", () => {
  class File {
    uri: string;
    name: string;
    constructor(uri: string, name = "") {
      this.uri = uri;
      this.name = name;
    }
    textSync(): string {
      throw new Error("not on disk");
    }
    delete(): void {}
  }
  class Directory {
    get exists(): boolean {
      return mockFolder.exists;
    }
    list(): unknown[] {
      if (mockFolder.entries instanceof Error) {
        throw mockFolder.entries;
      }
      return mockFolder.entries;
    }
  }
  return { File, Directory, Paths: { document: "file:///documents/" } };
});

const TRACKS = JSON.parse(
  readFileSync(
    path.join(
      __dirname,
      "..",
      "..",
      "targets",
      "watch",
      "Core",
      "Fixtures",
      "tracks.json",
    ),
    "utf8",
  ),
) as { valid: { json: Record<string, unknown> }[] };

const FREE = TRACKS.valid[1].json;

/** A workout of the watch started `ms` after FREE (before its end). */
function workout(ms: number): string {
  return JSON.stringify({ ...FREE, startedAtMs: Number(FREE.startedAtMs) + ms });
}

/** Doors with a store in memory and a folder of files by name. */
function doors(left: Record<string, string>) {
  let kept: unknown[] = [];
  let now = 1000;
  const on = new Map(
    Object.entries(left).map(([name, text]) => [`file:///left/${name}`, text]),
  );
  const told = jest.fn(() => Promise.resolve());
  const fake: WatchRunDoors = {
    store: {
      load: () => kept as never[],
      save: (list) => {
        kept = list;
        return true;
      },
    },
    read: (url) => on.get(url) ?? null,
    remove: (url) => {
      on.delete(url);
    },
    notify: told,
    now: () => (now += 1000),
    leftovers: () =>
      [...on.keys()].map((url) => ({ name: url.slice("file:///left/".length), url })),
  };
  return { fake, on, told };
}

const done = () => ({ done: jest.fn() });

test("each workout left in the folder waits, as if it had just come", async () => {
  const { fake, on, told } = doors({
    "workout-1.json": workout(0),
    "workout-2.json": workout(10_000),
  });
  expect(await receiveLeftovers(done(), fake)).toBe(2);
  expect(pendingWatchRuns(fake).map((run) => run.id)).toEqual([
    "left-workout-2.json",
    "left-workout-1.json",
  ]);
  expect(told).toHaveBeenCalledTimes(2);
  expect([...on.keys()]).toEqual([]);
});

test("a file not the watch's is left alone; a workout file that does not read goes", async () => {
  const { fake, on } = doors({
    "notes.txt": "hello",
    "workout-3.json": "{nope",
    "photo-4.json": workout(0),
  });
  expect(await receiveLeftovers(done(), fake)).toBe(0);
  expect(pendingWatchRuns(fake)).toEqual([]);
  expect([...on.keys()].sort()).toEqual([
    "file:///left/notes.txt",
    "file:///left/photo-4.json",
  ]);
});

test("opened twice, or heard from the queue too, a workout waits once, told once", async () => {
  const { fake, told } = doors({ "workout-5.json": workout(0) });
  // The queue heard it first, its file still in the folder.
  const queued = { id: "1765000000000", url: "file:///left/workout-5.json" };
  expect(
    await receiveWatchFile({ ...queued, metadata: { type: "track" } }, done(), {
      ...fake,
      // Its file not removed: deleting failed.
      remove: () => {},
    }),
  ).toBe(true);
  expect(await receiveLeftovers(done(), fake)).toBe(1);
  expect(await receiveLeftovers(done(), fake)).toBe(0);
  expect(pendingWatchRuns(fake)).toHaveLength(1);
  expect(told).toHaveBeenCalledTimes(1);
});

test("a workout that still cannot be kept stays for the next opening", async () => {
  const { fake, on } = doors({ "workout-6.json": workout(0) });
  fake.store.save = () => false;
  const files = done();
  expect(await receiveLeftovers(files, fake)).toBe(0);
  expect([...on.keys()]).toEqual(["file:///left/workout-6.json"]);
  expect(files.done).not.toHaveBeenCalled();
});

test("doors without a folder receive nothing", async () => {
  const { leftovers: _none, ...rest } = doors({ "workout-7.json": workout(0) }).fake;
  expect(await receiveLeftovers(done(), rest)).toBe(0);
});

describe("the phone's folder", () => {
  const list = PHONE_WATCH_RUN_DOORS.leftovers ?? (() => []);
  const { File } = jest.requireMock("expo-file-system") as {
    File: new (uri: string, name: string) => unknown;
  };

  test("lists its files only, on the iPhone", () => {
    mockFolder = {
      exists: true,
      entries: [
        new File("file:///documents/FilesReceived/workout-1.json", "workout-1.json"),
        {},
      ],
    };
    expect(list()).toEqual([
      { name: "workout-1.json", url: "file:///documents/FilesReceived/workout-1.json" },
    ]);
  });

  test("none when the folder is not there, or cannot be listed", () => {
    mockFolder = { exists: false, entries: [] };
    expect(list()).toEqual([]);
    mockFolder = { exists: true, entries: new Error("not allowed") };
    expect(list()).toEqual([]);
  });

  test("none on Android: Wear's own queue gives its files again", () => {
    mockFolder = {
      exists: true,
      entries: [
        new File("file:///documents/FilesReceived/workout-1.json", "workout-1.json"),
      ],
    };
    const os = jest.replaceProperty(Platform, "OS", "android");
    expect(list()).toEqual([]);
    os.restore();
  });
});
