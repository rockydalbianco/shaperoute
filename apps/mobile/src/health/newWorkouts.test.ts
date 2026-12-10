import type { FileTrack } from "../imports/fileTrack";
import { importedTrack } from "../imports/importFile";
import {
  FIRST_LOOK_DAYS,
  freshWorkouts,
  loadNotNow,
  MOST_CHECKED,
  NEW_WORKOUTS_FILE,
  newWorkouts,
  notNowMark,
  saveNotNow,
} from "./newWorkouts";
import type { HealthRoutes, RouteWorkout } from "./workoutRoutes";

// «New from your watch» (TASK-598 part B): the workouts with a route since
// the last look that MuW does not have yet. A fixed clock: no test reads the
// real one.

// The phone's documents folder, in memory, as introSeen.test.ts has it.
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

beforeEach(() => {
  disk.files.clear();
  disk.state.failing = false;
});

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 9, 18, 0);

function workout(id: string, startMs: number, hasRoute = true): RouteWorkout {
  return {
    id,
    startMs,
    endMs: startMs + HOUR,
    metres: 8200,
    sourceName: "COROS",
    sport: "running",
    hasRoute,
  };
}

/** A short run that starts at `startMs`, somewhere near Levico. */
function trackAt(startMs: number, lat = 46.01): FileTrack {
  return {
    points: [0, 10, 20].map((s, i) => ({
      point: [lat + i * 0.0001, 11.3 + i * 0.0002] as [number, number],
      timeMs: startMs + s * 1000,
    })),
    sport: "running",
  };
}

function keyOf(track: FileTrack): string {
  const outcome = importedTrack(track);
  if (outcome.kind !== "ok") {
    throw new Error("the test's track must be one MuW keeps");
  }
  return outcome.imported.id;
}

function reader(
  workouts: RouteWorkout[],
  tracks: Record<string, FileTrack | null> = {},
): HealthRoutes & { track: jest.Mock } {
  return {
    ask: jest.fn(async () => {}),
    workouts: jest.fn(async () => workouts),
    track: jest.fn(async (id: string) =>
      id in tracks
        ? tracks[id]
        : trackAt(workouts.find((w) => w.id === id)?.startMs ?? NOW),
    ),
  };
}

describe("freshWorkouts", () => {
  test("with no mark, those with a route of the last days", () => {
    const shown = freshWorkouts(
      [
        workout("today", NOW - 2 * HOUR),
        workout("no-route", NOW - 3 * HOUR, false),
        workout("old", NOW - (FIRST_LOOK_DAYS + 1) * DAY),
      ],
      null,
      NOW,
    );
    expect(shown.map((w) => w.id)).toEqual(["today"]);
  });

  test("after «Not now», only those that started later", () => {
    const mark = NOW - 5 * HOUR;
    const shown = freshWorkouts(
      [
        workout("later", NOW - HOUR),
        workout("the-mark", mark),
        workout("before", mark - HOUR),
      ],
      mark,
      NOW,
    );
    expect(shown.map((w) => w.id)).toEqual(["later"]);
  });

  test("a mark older than the last days still shows what came after it", () => {
    const mark = NOW - 30 * DAY;
    const shown = freshWorkouts([workout("weeks-ago", NOW - 20 * DAY)], mark, NOW);
    expect(shown.map((w) => w.id)).toEqual(["weeks-ago"]);
  });

  test("a workout dated in the future is none", () => {
    expect(freshWorkouts([workout("future", NOW + HOUR)], null, NOW)).toEqual([]);
  });
});

describe("newWorkouts", () => {
  test("leaves out those already in MuW, by the key of their route", async () => {
    const kept = workout("kept", NOW - 2 * HOUR);
    const fresh = workout("fresh", NOW - HOUR);
    const keptKey = keyOf(trackAt(kept.startMs));
    const alreadyKept = jest.fn(async (id: string) => id === keptKey);
    const found = await newWorkouts({
      routes: reader([fresh, kept]),
      nowMs: NOW,
      notNowMs: null,
      alreadyKept,
    });
    expect(found.map((w) => w.id)).toEqual(["fresh"]);
    expect(alreadyKept).toHaveBeenCalledTimes(2);
  });

  test("a route that cannot be read, or that MuW cannot keep, is no proposal", async () => {
    const found = await newWorkouts({
      routes: reader(
        [workout("none", NOW - HOUR), workout("too-old", NOW - 2 * HOUR)],
        {
          none: null,
          "too-old": trackAt(Date.UTC(2015, 0, 1)),
        },
      ),
      nowMs: NOW,
      notNowMs: null,
      alreadyKept: async () => false,
    });
    expect(found).toEqual([]);
  });

  test("Apple Health that fails is no workout", async () => {
    const failing: HealthRoutes = {
      ask: async () => {},
      workouts: async () => {
        throw new Error("Authorization not determined");
      },
      track: async () => null,
    };
    await expect(
      newWorkouts({
        routes: failing,
        nowMs: NOW,
        notNowMs: null,
        alreadyKept: async () => false,
      }),
    ).resolves.toEqual([]);
  });

  test(`reads at most ${MOST_CHECKED} routes`, async () => {
    const many = Array.from({ length: MOST_CHECKED + 5 }, (_, i) =>
      workout(`w${i}`, NOW - (i + 1) * HOUR),
    );
    const routes = reader(many);
    const found = await newWorkouts({
      routes,
      nowMs: NOW,
      notNowMs: null,
      alreadyKept: async () => false,
    });
    expect(found).toHaveLength(MOST_CHECKED);
    expect(routes.track).toHaveBeenCalledTimes(MOST_CHECKED);
  });
});

describe("the «Not now» mark", () => {
  test("is the newest start of those shown", () => {
    expect(notNowMark([workout("a", NOW - 3 * HOUR), workout("b", NOW - HOUR)])).toBe(
      NOW - HOUR,
    );
    expect(notNowMark([])).toBeNull();
  });

  test("stays on the phone for the next opening", () => {
    expect(loadNotNow()).toBeNull();
    saveNotNow(NOW - HOUR);
    expect(loadNotNow()).toBe(NOW - HOUR);
    expect([...disk.files.keys()]).toEqual([`file:///documents/${NEW_WORKOUTS_FILE}`]);
  });

  test("a phone that refuses, or a broken file, keeps no mark", () => {
    disk.state.failing = true;
    saveNotNow(NOW);
    expect(loadNotNow()).toBeNull();
    disk.state.failing = false;
    disk.files.set(`file:///documents/${NEW_WORKOUTS_FILE}`, "{not json");
    expect(loadNotNow()).toBeNull();
  });
});
