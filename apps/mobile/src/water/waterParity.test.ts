import { readFileSync, writeFileSync } from "fs";
import path from "path";

import type { Pause, Track, TrackFix } from "../navigation/trackRecorder";
import { type Stretch, trackOf, withDistance } from "./fakeTrack";
import { surfSession, WAVE_SPEED_HOLD_MS } from "./surfWaves";
import { topSpeedMps } from "./topSpeed";

/**
 * The waves and the top speed of the phone and of the Apple Watch are the
 * same numbers (TASK-533 part F, ADR-0428): the watch counts them while it
 * records (targets/watch/Core/Sources/WatchCore/SurfWaves.swift,
 * TopSpeed.swift), the phone when the track arrives (surfWaves.ts,
 * topSpeed.ts). Both read the made-up tracks of
 * targets/watch/Core/Fixtures/water.json and the numbers written there;
 * `WRITE_WATER_FIXTURE=1` writes the file again from the cases below; then
 * `npx prettier --write` it, as CI checks its format.
 */

const FILE = path.join(__dirname, "..", "..", "targets/watch/Core/Fixtures/water.json");

type FixtureFix = { lat: number; lon: number; timeMs: number; gap?: true };

type FixtureCase = {
  name: string;
  fixes: FixtureFix[];
  pauses: { fromMs: number; toMs: number }[];
  /** The metres of each wave, in their order. */
  waves: number[];
  longestM: number | null;
  /** Held for ten seconds, in metres a second. */
  topSpeedMps: number | null;
  /** Held for three seconds, as a surf session's, in metres a second. */
  surfTopSpeedMps: number | null;
};

type Made = { name: string; track: Track };

/** `track` with `seconds` more of each fix from `index` on, a pause of
 * those seconds before it, and its first fix after it a gap. */
function paused(track: Track, index: number, seconds: number): Track {
  const shift = seconds * 1000;
  const fromMs = track.fixes[index - 1].timeMs + 500;
  const fixes = track.fixes.map((fix, at): TrackFix =>
    at < index
      ? fix
      : { ...fix, timeMs: fix.timeMs + shift, ...(at === index ? { gap: true } : {}) },
  );
  const pauses: Pause[] = [{ fromMs, toMs: fromMs + shift }];
  return withDistance(fixes, pauses);
}

/** `track` with `count` fixes from `index` taken out: a hole longer than
 * the five seconds a window holds across. */
function holed(track: Track, index: number, count: number): Track {
  return withDistance(track.fixes.filter((_, at) => at < index || at >= index + count));
}

const ride = (seconds: number, mps = 5): Stretch => ({ mps, seconds });
const wait = (seconds: number): Stretch => ({ mps: 0.5, seconds });

const CASES: Made[] = [
  {
    // The water cards' session: rides of 40 and 120 metres.
    name: "surf session",
    track: trackOf([
      { mps: 1.2, seconds: 90 },
      { mps: 0.2, seconds: 120 },
      ride(8),
      { mps: 1.2, seconds: 60 },
      ride(20, 6),
      { mps: 0.2, seconds: 60 },
    ]),
  },
  {
    // A reach under sail with a gust of twelve seconds: 15.6 knots.
    name: "reach with a gust",
    track: trackOf([
      { mps: 5, seconds: 60 },
      { mps: 8, seconds: 12 },
      { mps: 5, seconds: 60 },
    ]),
  },
  { name: "paddling only", track: trackOf([{ mps: 1.2, seconds: 120 }]) },
  {
    name: "a short slow moment inside a ride",
    track: trackOf([wait(10), ride(4), { mps: 1, seconds: 1 }, ride(4), wait(10)]),
  },
  {
    name: "a long slow moment splits a ride",
    track: trackOf([wait(10), ride(5), { mps: 1, seconds: 3 }, ride(5), wait(10)]),
  },
  { name: "a ride too short", track: trackOf([wait(10), ride(3), wait(10)]) },
  {
    name: "a jump of the GPS",
    track: trackOf([wait(10), ride(6), { mps: 100, seconds: 1 }, ride(6), wait(10)]),
  },
  {
    // Fix 16 is the last of the first six seconds of riding.
    name: "a pause in a ride",
    track: paused(trackOf([wait(10), ride(12), wait(10)]), 17, 60),
  },
  {
    name: "a hole in the fixes",
    track: holed(trackOf([wait(10), ride(20), wait(10)]), 17, 6),
  },
];

function caseOf({ name, track }: Made): FixtureCase {
  const session = surfSession(track);
  return {
    name,
    fixes: track.fixes.map(({ point: [lat, lon], timeMs, gap }) => ({
      lat,
      lon,
      timeMs,
      ...(gap === true ? { gap } : {}),
    })),
    pauses: (track.pauses ?? []).map(({ fromMs, toMs }) => ({
      fromMs,
      toMs: toMs ?? fromMs,
    })),
    waves: session.waves.map((wave) => wave.metres),
    longestM: session.longestM,
    topSpeedMps: topSpeedMps(track),
    surfTopSpeedMps: topSpeedMps(track, WAVE_SPEED_HOLD_MS),
  };
}

/** The track of a case of the file, as the phone keeps it. */
function trackOfCase(entry: FixtureCase): Track {
  return withDistance(
    entry.fixes.map(({ lat, lon, timeMs, gap }) => ({
      point: [lat, lon],
      timeMs,
      accuracyM: 4,
      ...(gap === true ? { gap } : {}),
    })),
    entry.pauses,
  );
}

function fileOf(cases: FixtureCase[]): string {
  return `${JSON.stringify({ version: 1, cases }, null, 2)}\n`;
}

describe("the water numbers of the phone and of the watch", () => {
  if (process.env.WRITE_WATER_FIXTURE === "1") {
    writeFileSync(FILE, fileOf(CASES.map(caseOf)));
  }
  const file = JSON.parse(readFileSync(FILE, "utf8")) as {
    version: number;
    cases: FixtureCase[];
  };

  it("are the ones of water.json, as the cases write it", () => {
    // When this fails, run the test with WRITE_WATER_FIXTURE=1, then prettier.
    expect(file).toEqual({ version: 1, cases: CASES.map(caseOf) });
  });

  it("come again from each track of the file", () => {
    for (const entry of file.cases) {
      const track = trackOfCase(entry);
      const session = surfSession(track);
      expect([entry.name, session.waves.map((wave) => wave.metres)]).toEqual([
        entry.name,
        entry.waves,
      ]);
      expect([entry.name, topSpeedMps(track)]).toEqual([entry.name, entry.topSpeedMps]);
      expect([entry.name, topSpeedMps(track, WAVE_SPEED_HOLD_MS)]).toEqual([
        entry.name,
        entry.surfTopSpeedMps,
      ]);
    }
  });

  it("say what each case is there for", () => {
    const of = (name: string) => file.cases.find((entry) => entry.name === name);
    expect(of("surf session")?.waves).toHaveLength(2);
    expect(of("reach with a gust")?.topSpeedMps).toBeCloseTo(8, 0);
    expect(of("paddling only")?.waves).toEqual([]);
    expect(of("a short slow moment inside a ride")?.waves).toHaveLength(1);
    expect(of("a long slow moment splits a ride")?.waves).toHaveLength(2);
    expect(of("a ride too short")?.waves).toEqual([]);
    expect(of("a jump of the GPS")?.waves).toHaveLength(2);
    expect(of("a pause in a ride")?.waves).toHaveLength(2);
    expect(of("a pause in a ride")?.pauses).toHaveLength(1);
    expect(of("a hole in the fixes")?.waves).toHaveLength(2);
  });
});
