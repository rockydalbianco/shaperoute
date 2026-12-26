import { setCurrentOwner } from "../account/currentOwner";
import { FREE_ROUTE } from "../navigation/freeRun";
import { emptyTrack, type Track } from "../navigation/trackRecorder";
import * as trackStore from "../navigation/trackStore";
import { basketTap, endBasket, newBasket } from "./basketState";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { endMatch, newMatch, tap } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { matchOfRecording, spanInFile } from "./matchWaiting";
import { endTennis, newTennis, tennisTap } from "./tennisState";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";

// The match of a run of the phone not saved yet (TASK-552 part F6h): one
// that takes its place as the match under way leaves it in the file, for
// the end of that run. The three stores, with the real files.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: disk } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
/** The run of the phone in the file: 40 minutes from here. */
const T0 = 1_800_000_000_000;

type Any = { startedMs: number; endedMs: number | null; firstFixMs?: number };
type Store = {
  name: string;
  load: (of?: (match: Any) => boolean) => Any | null;
  save: (match: Any | null) => boolean;
  /** A match begun at `atMs`, with a tap or never touched. */
  played: (atMs: number) => Any;
  untouched: (atMs: number) => Any;
};

const STORES = [
  {
    name: "football",
    load: loadMatch,
    save: saveMatch,
    played: (atMs) =>
      endMatch(tap(newMatch("football", atMs), "goal", atMs + MIN), atMs + 40 * MIN),
    untouched: (atMs) => newMatch("football", atMs),
  },
  {
    name: "basketball",
    load: loadCourtMatch,
    save: saveCourtMatch,
    played: (atMs) =>
      endBasket(basketTap(newBasket(atMs), "two", atMs + MIN), atMs + 40 * MIN),
    untouched: (atMs) => newBasket(atMs),
  },
  {
    name: "tennis",
    load: loadTennisMatch,
    save: saveTennisMatch,
    played: (atMs) =>
      endTennis(
        tennisTap(newTennis("tennis", atMs), "ace", atMs + MIN),
        atMs + 40 * MIN,
      ),
    untouched: (atMs) => newTennis("tennis", atMs),
  },
] as unknown as Store[];

/** A run of the phone stopped and not saved, from T0. */
function runWaits(): void {
  const run = trackStore.startRun(FREE_ROUTE, T0);
  for (const minute of [0, 20, 40]) {
    run.onFix(
      {
        point: [46.0122 + minute / 10_000, 11.2986],
        timeMs: T0 + minute * MIN,
        accuracyM: 5,
      },
      false,
    );
  }
  run.stop();
}

/** A track whose first fix is at `atMs`. */
const from = (atMs: number): Track => ({
  ...emptyTrack(),
  fixes: [{ point: [46.0122, 11.2986], timeMs: atMs, accuracyM: 5 }],
});

/** The matches in the store's file, of every account. */
const inFile = () => {
  const [file] = [...disk].filter(([name]) => /match\.json$/.test(name));
  return file === undefined ? [] : (JSON.parse(file[1]) as Any[]);
};
const starts = () => inFile().map((one) => one.startedMs);

beforeEach(() => {
  disk.clear();
  trackStore.clearRun();
  setCurrentOwner(7);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe.each(STORES)("$name", ({ load, save, played, untouched }) => {
  test("another match takes its place: it waits, and is there again after", () => {
    runWaits();
    const phone = played(T0);
    save(phone);
    const other = played(T0 - DAY);
    expect(save(other)).toBe(true);
    expect(load()).toEqual(other);
    expect(load((one) => one.startedMs === T0)).toEqual(phone);
    // Every change of the other leaves it there, and reads no run.
    const reads = jest.spyOn(trackStore, "loadRun");
    save({ ...other, endedMs: null });
    save(other);
    expect(reads).not.toHaveBeenCalled();
    expect(starts()).toEqual([T0 - DAY, T0]);
    save(null);
    expect(load()).toEqual(phone);
    save(null);
    expect(load()).toBeNull();
  });

  test("asked for again by its own end, it is the only one", () => {
    runWaits();
    const phone = played(T0);
    save(phone);
    save(played(T0 - DAY));
    save({ ...phone, endedMs: null });
    expect(starts()).toEqual([T0]);
    save(null);
    expect(load()).toBeNull();
  });

  test("a third one: the phone's still waits, the second is gone", () => {
    runWaits();
    save(played(T0));
    save(played(T0 - DAY));
    save(untouched(T0 + DAY));
    expect(starts()).toEqual([T0 + DAY, T0]);
  });

  test.each([
    ["never touched", () => save(untouched(T0)), runWaits],
    ["its run gone", () => save(played(T0)), () => {}],
    ["of no run in the file", () => save(played(T0 - 5 * DAY)), runWaits],
  ])("%s: written over, as always", (_, keep, run) => {
    run();
    keep();
    save(played(T0 - DAY));
    expect(starts()).toEqual([T0 - DAY]);
  });

  test("another account's stay as they are", () => {
    runWaits();
    save(played(T0));
    save(played(T0 - DAY));
    setCurrentOwner(8);
    expect(load()).toBeNull();
    save(played(T0 + DAY));
    save(null);
    setCurrentOwner(7);
    expect(starts()).toEqual([T0 - DAY, T0]);
  });

  test("the one stamped with the recording's first fix comes first", () => {
    const phone = { ...played(T0 - 15 * MIN), firstFixMs: T0 };
    const watch = { ...played(T0 + 2 * MIN), firstFixMs: T0 + 2 * MIN };
    runWaits();
    save(phone);
    save(watch);
    const near = (one: Any) => Math.abs(one.startedMs - T0) < 20 * MIN;
    expect(matchOfRecording(load, from(T0), near)).toEqual(phone);
    expect(matchOfRecording(load, from(T0 + 2 * MIN), near)).toEqual(watch);
    // Neither is stamped with it, or no fix yet: the one under way.
    expect(matchOfRecording(load, from(T0 + 9 * MIN), near)).toEqual(watch);
    expect(matchOfRecording(load, emptyTrack(), near)).toEqual(watch);
    expect(matchOfRecording(load, from(T0), () => false)).toBeNull();
  });
});

test("the span of the run in the file, and none without a line", () => {
  expect(spanInFile()).toBeNull();
  runWaits();
  expect(spanInFile()).toEqual([T0, T0 + 40 * MIN]);
});
