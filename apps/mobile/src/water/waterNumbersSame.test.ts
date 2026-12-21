import { metresBetween } from "../map/coordinates";
import {
  addFix,
  emptyTrack,
  pauseTrack,
  resumeTrack,
  stepAt,
  type Track,
} from "../navigation/trackRecorder";
import { speedIn, speedUnit } from "../units/runFormat";
import type { Units } from "../units/units";
import { BEACH, START_MS } from "./fakeTrack";
import {
  surfSession,
  WAVE_GAP_MS,
  WAVE_MIN_M,
  WAVE_MIN_MPS,
  WAVE_MIN_MS,
  WAVE_SPEED_HOLD_MS,
  type Wave,
} from "./surfWaves";
import { MAX_STEP_MS, MAX_WATER_MPS, TOP_SPEED_HOLD_MS, topSpeedMps } from "./topSpeed";
import { waterNumbers, waterNumbersKeeper, type WaterNumbers } from "./waterNumbers";
import { countsWaves, inKnots, inNauticalMiles, type WaterSport } from "./waterSport";
import { KNOTS_UNIT, knotsNumber, nauticalMilesNumber } from "./waterUnits";

/**
 * «The same numbers» (TASK-557 part E): the water numbers worked out a fix
 * at a time are the very ones the whole track gave before, to the last
 * digit, fix by fix, on made-up outings with pauses, holes in the fixes,
 * jumps of the GPS and a track begun again. The whole readings of before
 * are copied here as they were, so the test does not lean on the code it
 * checks.
 */

// ---- The readings as they were before TASK-557 part E ----

function topSpeedBefore(
  track: Track,
  holdMs: number = TOP_SPEED_HOLD_MS,
): number | null {
  let top: number | null = null;
  let back = 0;
  let metres = 0;
  let ms = 0;
  for (let index = 1; index < track.fixes.length; index += 1) {
    const step = stepAt(track, index);
    const jump =
      track.fixes[index].gap === true ||
      step.ms <= 0 ||
      step.ms > MAX_STEP_MS ||
      step.metres / (step.ms / 1000) > MAX_WATER_MPS;
    if (jump) {
      back = index;
      metres = 0;
      ms = 0;
      continue;
    }
    metres += step.metres;
    ms += step.ms;
    while (back + 1 < index) {
      const first = stepAt(track, back + 1);
      if (ms - first.ms < holdMs) {
        break;
      }
      metres -= first.metres;
      ms -= first.ms;
      back += 1;
    }
    if (ms >= holdMs) {
      const speed = metres / (ms / 1000);
      if (top === null || speed > top) {
        top = speed;
      }
    }
  }
  return top;
}

function surfWavesBefore(track: Track): Wave[] {
  const waves: Wave[] = [];
  let from: number | null = null;
  let to = 0;
  let metres = 0;
  let ms = 0;
  let slowM = 0;
  let slowMs = 0;
  const close = () => {
    if (from !== null && ms >= WAVE_MIN_MS && metres >= WAVE_MIN_M) {
      waves.push({ from, to, startMs: track.fixes[from].timeMs, metres, ms });
    }
    from = null;
    metres = 0;
    ms = 0;
    slowM = 0;
    slowMs = 0;
  };
  for (let index = 1; index < track.fixes.length; index += 1) {
    const step = stepAt(track, index);
    const speed = step.ms > 0 ? step.metres / (step.ms / 1000) : 0;
    const broken =
      track.fixes[index].gap === true ||
      step.ms <= 0 ||
      step.ms > MAX_STEP_MS ||
      speed > MAX_WATER_MPS;
    if (broken) {
      close();
      continue;
    }
    if (speed >= WAVE_MIN_MPS) {
      if (from === null) {
        from = index - 1;
      } else {
        metres += slowM;
        ms += slowMs;
      }
      metres += step.metres;
      ms += step.ms;
      slowM = 0;
      slowMs = 0;
      to = index;
    } else if (from !== null) {
      slowM += step.metres;
      slowMs += step.ms;
      if (slowMs > WAVE_GAP_MS) {
        close();
      }
    }
  }
  close();
  return waves;
}

function waterNumbersBefore(
  sport: WaterSport,
  track: Track,
  units: Units,
): WaterNumbers {
  const knots = inKnots(sport);
  const surf = countsWaves(sport);
  const top = topSpeedBefore(track, surf ? WAVE_SPEED_HOLD_MS : undefined);
  const waves = surf ? surfWavesBefore(track) : null;
  const longestM =
    waves === null || waves.length === 0
      ? null
      : Math.max(...waves.map((wave) => wave.metres));
  return {
    topSpeed:
      top === null
        ? "–"
        : knots
          ? knotsNumber(top)
          : speedIn(top, 1000, units).toFixed(1),
    speedUnit: knots ? KNOTS_UNIT : speedUnit(units),
    nauticalMiles: inNauticalMiles(sport) ? nauticalMilesNumber(track.distanceM) : null,
    waves: waves === null ? null : String(waves.length),
    longestWave:
      waves === null ? null : longestM === null ? "–" : String(Math.round(longestM)),
  };
}

// ---- Made-up outings ----

/** The same numbers every run: a small seeded generator. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const METRES_PER_DEGREE = 111_195;

/**
 * Every track a recording of `fixes` fixes goes through, in order: a fix
 * about each second at speeds that change every few seconds (paddling,
 * rides, gusts), with pauses, holes of tens of seconds, jumps of the GPS
 * and a fix now and then too near to keep.
 */
function outing(seed: number, fixes: number): Track[] {
  const random = seeded(seed);
  const tracks: Track[] = [];
  let track = emptyTrack();
  let north = 0;
  let east = 0;
  let timeMs = START_MS;
  let mps = 1;
  for (let n = 0; n < fixes; n += 1) {
    const roll = random();
    if (roll < 0.08) {
      mps = [0.8, 1.4, 3.5, 4.8, 6, 9, 13][Math.floor(random() * 7)];
    }
    timeMs += 1000 + Math.floor(random() * 400) - 200;
    if (roll > 0.995) {
      // A hole in the fixes.
      timeMs += 6_000 + Math.floor(random() * 30_000);
    }
    north += mps * (0.6 + random() * 0.4);
    east += mps * (random() - 0.5) * 0.6;
    const jump = roll > 0.99 && roll <= 0.995 ? 900 : 0;
    const before: Track = track;
    if (roll > 0.985 && roll <= 0.99) {
      // A pause of a minute or so.
      track = pauseTrack(track, timeMs);
      tracks.push(track);
      timeMs += 40_000 + Math.floor(random() * 60_000);
      track = resumeTrack(track, timeMs);
      tracks.push(track);
    }
    track = addFix(track, {
      point: [
        BEACH[0] + (north + jump) / METRES_PER_DEGREE,
        BEACH[1] + east / METRES_PER_DEGREE,
      ],
      timeMs,
      accuracyM: 4,
    });
    if (track !== before) {
      tracks.push(track);
    }
  }
  return tracks;
}

const SPORTS: readonly WaterSport[] = [
  "sailing",
  "windsurfing",
  "kitesurfing",
  "surfing",
];

describe("the water numbers a fix at a time", () => {
  it("reads the whole track as it was read before", () => {
    for (const seed of [1, 2, 3]) {
      const tracks = outing(seed, 2_000);
      const track = tracks[tracks.length - 1];
      expect(topSpeedMps(track)).toBe(topSpeedBefore(track));
      expect(topSpeedMps(track, WAVE_SPEED_HOLD_MS)).toBe(
        topSpeedBefore(track, WAVE_SPEED_HOLD_MS),
      );
      const waves = surfWavesBefore(track);
      // Outings with all that can happen: pauses, rides, a top speed.
      expect(track.pauses?.length ?? 0).toBeGreaterThan(0);
      expect(track.fixes.some((fix) => fix.gap === true)).toBe(true);
      expect(waves.length).toBeGreaterThan(0);
      expect(topSpeedBefore(track)).not.toBeNull();
      expect(surfSession(track)).toEqual({
        waves,
        longestM:
          waves.length === 0 ? null : Math.max(...waves.map((wave) => wave.metres)),
      });
    }
  });

  it.each(SPORTS)("gives %s the same numbers, fix by fix", (sport) => {
    const keeper = waterNumbersKeeper();
    const units: Units = sport === "surfing" ? "mi" : "km";
    let fixes = 0;
    for (const seed of [11, 12]) {
      // The second outing begins again: the keeper reads it from its start.
      for (const track of outing(seed, 700)) {
        expect(keeper(sport, track, units)).toEqual(
          waterNumbersBefore(sport, track, units),
        );
        fixes += 1;
      }
    }
    expect(fixes).toBeGreaterThan(500);
  });

  it("reads again a track that did not grow at its end", () => {
    const keeper = waterNumbersKeeper();
    const tracks = outing(21, 600);
    const longer = tracks[tracks.length - 1];
    keeper("surfing", longer, "km");
    // A fix taken away, then the same track again, then another sport.
    const shorter: Track = {
      ...longer,
      fixes: longer.fixes.slice(0, -40),
      distanceM: longer.distanceM,
    };
    expect(keeper("surfing", shorter, "km")).toEqual(
      waterNumbersBefore("surfing", shorter, "km"),
    );
    expect(keeper("surfing", shorter, "km")).toEqual(
      waterNumbersBefore("surfing", shorter, "km"),
    );
    expect(keeper("sailing", longer, "km")).toEqual(
      waterNumbersBefore("sailing", longer, "km"),
    );
    // A fix in the middle changed, the length the same.
    const moved: Track = {
      ...longer,
      fixes: longer.fixes.map((fix, at) =>
        at === 300 ? { ...fix, point: [fix.point[0] + 0.0002, fix.point[1]] } : fix,
      ),
    };
    expect(keeper("sailing", moved, "km")).toEqual(
      waterNumbersBefore("sailing", moved, "km"),
    );
    expect(
      metresBetween(moved.fixes[300].point, longer.fixes[300].point),
    ).toBeGreaterThan(0);
  });

  it("gives the whole reading through waterNumbers, as before", () => {
    const track = outing(31, 1_200).pop() as Track;
    for (const sport of SPORTS) {
      expect(waterNumbers(sport, track, "km")).toEqual(
        waterNumbersBefore(sport, track, "km"),
      );
    }
  });

  it("reads each new fix alone, not the whole track again", () => {
    const tracks = outing(41, 4_000);
    const keeper = waterNumbersKeeper();
    // Steps read for the last 500 fixes: before, every fix read the whole
    // track (thousands of steps a fix); now a handful each.
    const steps = jest.spyOn(
      jest.requireActual("../navigation/trackRecorder"),
      "stepAt",
    );
    for (const track of tracks.slice(0, -500)) {
      keeper("surfing", track, "km");
    }
    steps.mockClear();
    const last = tracks.slice(-500);
    for (const track of last) {
      keeper("surfing", track, "km");
    }
    const perFix = steps.mock.calls.length / last.length;
    steps.mockRestore();
    expect(perFix).toBeGreaterThan(0);
    expect(perFix).toBeLessThan(20);
  });
});
