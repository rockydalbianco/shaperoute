import { File, Paths } from "expo-file-system";

import { activityKey } from "../activities/activityKey";
import type { SavedRun } from "../navigation/trackStore";
import {
  clearSkiDay,
  DAY_MS,
  dropPending,
  flushGear,
  GEAR_SAVE_MS,
  loadDayResort,
  loadGear,
  loadPending,
  loadSnow,
  onSkiDayChange,
  queueSkiDay,
  requestOf,
  saveDayResort,
  saveGear,
  saveGearSoon,
  saveSnow,
  SKI_DAY_FILE,
} from "./skiDayStore";

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  // A write that fails after the file was emptied: the app closed by iOS
  // in between, or the phone full (TASK-566).
  const failingWrites = new Set<string>();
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
      if (failingWrites.has(this.uri)) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return {
    File,
    Paths: { document: { uri: "file:///documents/" } },
    files,
    failingWrites,
  };
});

const disk = jest.requireMock<{
  files: Map<string, string>;
  failingWrites: Set<string>;
}>("expo-file-system");

// What the skier gives of a day (TASK-406 part D2), on the phone.

const NOW = 1_793_610_000_000;
const RESORT = { id: "aaa1", name: "Alpe Bianca" };
const FIRST = { point: [46.38, 11.52] as [number, number], timeMs: NOW - 3_600_000 };
const RUN = { track: { fixes: [FIRST] } } as unknown as SavedRun;

beforeEach(() => {
  // The file and its copy (TASK-566).
  disk.files.clear();
  disk.failingWrites.clear();
});

test("a resort chosen today is the day's; one of another day is not", () => {
  expect(loadDayResort(NOW)).toBeNull();
  saveDayResort(RESORT, NOW);
  expect(loadDayResort(NOW + 1000)).toEqual({ ...RESORT, at: NOW });
  expect(loadDayResort(NOW + DAY_MS)).toBeNull();
});

test("«Save» queues the day's choices under the run's key; the gear stays", () => {
  saveDayResort(RESORT, NOW);
  saveSnow("powder");
  saveGear("  Ski   Atomic  Redster ");
  queueSkiDay(RUN, NOW);
  expect(loadPending()).toEqual([
    {
      key: activityKey(FIRST),
      at: NOW,
      request: { resort_id: "aaa1", gear: "Ski Atomic Redster", snow: "powder" },
    },
  ]);
  clearSkiDay();
  expect(loadDayResort(NOW)).toBeNull();
  expect(loadSnow()).toBeNull();
  expect(loadGear()).toBe("  Ski   Atomic  Redster ");
  // Saved again, the same day is queued once.
  queueSkiDay(RUN, NOW + 1);
  expect(loadPending()).toHaveLength(1);
  expect(loadPending()[0].request).toEqual({
    resort_id: null,
    gear: "Ski Atomic Redster",
    snow: null,
  });
  dropPending(activityKey(FIRST));
  expect(loadPending()).toEqual([]);
});

test("a day with nothing given queues nothing", () => {
  queueSkiDay(RUN, NOW);
  expect(loadPending()).toEqual([]);
  expect(requestOf({ resort: null, snow: null, gear: "   " })).toBeNull();
});

test("an old resort is not sent with today's day", () => {
  saveDayResort(RESORT, NOW - DAY_MS - 1);
  saveSnow("icy");
  queueSkiDay(RUN, NOW);
  expect(loadPending()[0].request.resort_id).toBeNull();
});

test("every change is told", () => {
  const told = jest.fn();
  const stop = onSkiDayChange(told);
  saveSnow("spring");
  saveGear("Snowboard");
  stop();
  saveSnow(null);
  expect(told).toHaveBeenCalledTimes(2);
});

test("a broken file is an empty day", () => {
  const file = new File(Paths.document, SKI_DAY_FILE);
  file.create({ overwrite: true });
  file.write("{not json");
  expect(loadDayResort(NOW)).toBeNull();
  expect(loadPending()).toEqual([]);
  expect(loadGear()).toBe("");
});

// TASK-557 part B: the gear being written goes to the file once, a moment
// after the last letter; whatever reads it writes it first.

test("the gear written letter by letter is kept once, after the last letter", () => {
  jest.useFakeTimers();
  try {
    const told = jest.fn();
    const stop = onSkiDayChange(told);
    saveGearSoon("S");
    saveGearSoon("Sk");
    saveGearSoon("Ski");
    expect(told).not.toHaveBeenCalled();
    jest.advanceTimersByTime(GEAR_SAVE_MS);
    expect(told).toHaveBeenCalledTimes(1);
    stop();
    expect(loadGear()).toBe("Ski");
  } finally {
    jest.useRealTimers();
  }
});

test("«Save» touched within the wait still sends every letter", () => {
  jest.useFakeTimers();
  try {
    saveSnow("powder");
    saveGearSoon("Ski Atomic Redster");
    queueSkiDay(RUN, NOW);
    expect(loadPending()[0].request).toEqual({
      resort_id: null,
      gear: "Ski Atomic Redster",
      snow: "powder",
    });
    // Nothing waits after: the timer does not write it a second time.
    const told = jest.fn();
    const stop = onSkiDayChange(told);
    jest.advanceTimersByTime(GEAR_SAVE_MS);
    stop();
    expect(told).not.toHaveBeenCalled();
    flushGear();
    expect(told).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});

// TASK-566: the file is written through a copy beside it.
const DAY_URI = `file:///documents/${SKI_DAY_FILE}`;
const DAY_COPY_URI = `${DAY_URI}.copy`;

test("a save cut short after the file was emptied keeps the days still to send", () => {
  saveDayResort(RESORT, NOW);
  saveSnow("powder");
  queueSkiDay(RUN, NOW);
  disk.failingWrites.add(DAY_URI);
  saveGear("Skis 170");
  expect(disk.files.get(DAY_URI)).toBe("");
  expect(loadPending().map((day) => day.key)).toEqual([activityKey(FIRST)]);
  expect(loadGear()).toBe("Skis 170");
});

test("a copy that could not be written leaves the day of before", () => {
  saveGear("Skis 170");
  disk.failingWrites.add(DAY_COPY_URI);
  saveGear("Board");
  expect(loadGear()).toBe("Skis 170");
});

test("a file kept before the copy existed is read as it is", () => {
  disk.files.set(
    DAY_URI,
    JSON.stringify({
      resort: { ...RESORT, at: NOW },
      snow: "powder",
      gear: "Skis 170",
      pending: [],
    }),
  );
  expect(loadDayResort(NOW)).toEqual({ ...RESORT, at: NOW });
  expect(loadSnow()).toBe("powder");
  expect(loadGear()).toBe("Skis 170");
  expect(disk.files.has(DAY_COPY_URI)).toBe(false);
});
