import { readFileSync } from "fs";
import path from "path";

import { emptyTrack } from "../navigation/trackRecorder";
import SAME_NUMBERS from "./__fixtures__/trackOfSameNumbers.json";
import { trackOf, watchRunOf } from "./watchRun";
import { decodeWatchTrack, type WatchTrack } from "./watchTrack";

// The watch's workout as the phone's run (TASK-370 part B3c2).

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
) as { valid: { json: unknown }[] };

function fixture(i: number): WatchTrack {
  const read = decodeWatchTrack(TRACKS.valid[i].json);
  if (!read.ok) {
    throw new Error(read.error);
  }
  return read.track;
}

/** A run north, a fix every 20 m and 6 s, with `pauses`. */
function north(count: number, pauses: WatchTrack["pauses"] = []): WatchTrack {
  return {
    activity: "running",
    startedAtMs: 0,
    endedAtMs: count * 6000,
    status: "stopped",
    route: null,
    fixes: Array.from({ length: count }, (_, i) => ({
      point: [46 + (i * 20) / 111_195, 11] as [number, number],
      timeMs: 1000 + i * 6000,
      accuracyM: 5,
      altitudeM: null,
    })),
    pauses,
    distanceM: 0,
    movingMs: 0,
    kcal: null,
    heartAvgBpm: null,
  };
}

test("a run along a route is scored, with its similarity, walks and word", () => {
  const made = watchRunOf(fixture(0));
  expect(made.kind).toBe("route");
  if (made.kind !== "route") {
    return;
  }
  expect(made.run).toMatchObject({
    version: 1,
    similarity: 0.93,
    walks: [[1, 2]],
    word: "IO",
    status: "arrived",
  });
  expect(made.run.route).toHaveLength(4);
  // A run's file says no sport.
  expect(made.run.activity).toBeUndefined();
});

test("a run without a route is a free run", () => {
  const made = watchRunOf(fixture(1));
  expect(made.kind).toBe("free");
  expect(made.run.route).toEqual([]);
  expect(made.run.status).toBe("stopped");
});

test("an unknown similarity scores nothing, another sport says itself", () => {
  const made = watchRunOf({
    ...fixture(2),
    activity: "cycling",
  });
  expect(made.kind === "route" && made.run.similarity).toBe(0);
  expect(made.run.activity).toBe("cycling");
});

test("the line's metres are the phone's, with no metres across a pause", () => {
  const straight = trackOf(north(6));
  expect(straight.fixes).toHaveLength(6);
  expect(straight.distanceM).toBeCloseTo(100, 0);
  // Paused between the third and the fourth fix.
  const paused = trackOf(north(6, [{ fromMs: 14_000, toMs: 18_000 }]));
  expect(paused.pauses).toEqual([{ fromMs: 14_000, toMs: 18_000 }]);
  expect(paused.fixes[3].gap).toBe(true);
  expect(paused.distanceM).toBeCloseTo(80, 0);
});

test("fixes a phone would leave out are left out", () => {
  const track = north(3);
  track.fixes[1] = { ...track.fixes[1], accuracyM: 90 };
  expect(trackOf(track).fixes).toHaveLength(2);
});

// Only what came from the workout's start on (TASK-585, ADR-0455).

/** The fixes of `track` moved by `ms`, its start and pauses as they are. */
function shifted(track: WatchTrack, ms: number): WatchTrack["fixes"] {
  return track.fixes.map((fix) => ({ ...fix, timeMs: fix.timeMs + ms }));
}

test("the same numbers as before for every workout inside its own time", () => {
  const poor = north(3);
  poor.fixes[1] = { ...poor.fixes[1], accuracyM: 90 };
  const tracks: Record<string, WatchTrack> = {
    ...Object.fromEntries(
      TRACKS.valid.map((_, i) => [`tracks.json valid ${i}`, fixture(i)]),
    ),
    "north 6": north(6),
    "north 6 paused": north(6, [{ fromMs: 14_000, toMs: 18_000 }]),
    "north 3 poor fix": poor,
    "north 40 two pauses": north(40, [
      { fromMs: 30_000, toMs: 45_000 },
      { fromMs: 120_000, toMs: 121_000 },
    ]),
  };
  // Computed by trackOf before TASK-585, every fix and pause inside.
  expect(Object.keys(tracks).sort()).toEqual(Object.keys(SAME_NUMBERS).sort());
  for (const [name, track] of Object.entries(tracks)) {
    expect(trackOf(track)).toEqual(SAME_NUMBERS[name as keyof typeof SAME_NUMBERS]);
  }
});

test("a gym after a run carries none of the run's line or pauses", () => {
  const run = north(6, [{ fromMs: 14_000, toMs: 18_000 }]);
  const gym: WatchTrack = {
    ...run,
    activity: "gym",
    startedAtMs: 600_000,
    endedAtMs: 900_000,
    // An earlier gym's pause too: the watch keeps those as well.
    pauses: [...run.pauses, { fromMs: 400_000, toMs: 450_000 }],
  };
  expect(trackOf(gym)).toEqual(emptyTrack());
  const made = watchRunOf(gym);
  expect(made.kind).toBe("free");
  expect(made.run.track).toEqual(emptyTrack());
  expect(made.run.activity).toBe("gym");
});

test("of an earlier workout and this one, only this one's line is made", () => {
  const before = north(6, [{ fromMs: 14_000, toMs: 18_000 }]);
  const now = north(6, [{ fromMs: 114_000, toMs: 118_000 }]);
  const both: WatchTrack = {
    ...now,
    startedAtMs: 100_000,
    endedAtMs: 136_000,
    fixes: [...before.fixes, ...shifted(now, 100_000)],
    pauses: [...before.pauses, ...now.pauses],
  };
  const made = trackOf(both);
  expect(made.fixes).toHaveLength(6);
  expect(made.fixes[0].timeMs).toBe(101_000);
  expect(made.pauses).toEqual([{ fromMs: 114_000, toMs: 118_000 }]);
  expect(made.distanceM).toBeCloseTo(80, 0);
});

test("a fix at the start stays; a pause ended at the start goes", () => {
  const track: WatchTrack = {
    ...north(2),
    startedAtMs: 1000,
    pauses: [{ fromMs: 500, toMs: 1000 }],
  };
  const made = trackOf(track);
  expect(made.fixes.map((fix) => fix.timeMs)).toEqual([1000, 7000]);
  expect(made.pauses).toBeUndefined();
});
