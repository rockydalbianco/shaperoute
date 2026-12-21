import type { LatLon } from "@shaperoute/shared-types";

import {
  addFix,
  emptyTrack,
  pauseTrack,
  resumeTrack,
  type Track,
} from "../navigation/trackRecorder";
import { mountainTour } from "./mountainPhases";
import { mountainTourKeeper } from "./mountainTourKeeper";
import type { SkinChange } from "./skinChanges";

/**
 * «The same numbers» (TASK-557 part E): the tour worked out a fix at a time
 * is the very one `mountainTour` gives from the whole track, to the last
 * digit, fix by fix: climbs with their bumps, changeovers, descents, a
 * lift, fixes without a height, a pause, the marks by hand, and a tour
 * begun again.
 */

const START: LatLon = [46.4, 11.8];
const METRE = 1 / 111_195;
const T0 = 1_800_000_000_000;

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

/** A stretch of a tour: how long, a fix how often, metres a second along
 * and up; a pause halfway when asked. */
type Part = {
  seconds: number;
  every: number;
  along: number;
  rise: number;
  pause?: true;
};

const CLIMB = (seconds: number, pause?: true): Part => ({
  seconds,
  every: 8,
  along: 0.8,
  rise: 0.17,
  pause,
});
const STAND = (seconds: number): Part => ({ seconds, every: 60, along: 0.05, rise: 0 });
const DESCENT = (seconds: number): Part => ({
  seconds,
  every: 3,
  along: 8,
  rise: -0.8,
});
const LIFT = (seconds: number): Part => ({ seconds, every: 4, along: 4, rise: 1.2 });

const DAY: Part[] = [
  CLIMB(1800),
  STAND(300),
  DESCENT(600),
  STAND(240),
  LIFT(480),
  STAND(120),
  DESCENT(400),
  STAND(200),
  CLIMB(1200, true),
  STAND(200),
  DESCENT(300),
];

/** Every track a recording of `parts` goes through, in order. */
function tour(seed: number, parts: readonly Part[], from = T0): Track[] {
  const random = seeded(seed);
  const tracks: Track[] = [];
  let track = emptyTrack();
  let north = 0;
  let height = 1500;
  let timeMs = from;
  const fix = () => {
    const before = track;
    track = addFix(track, {
      point: [START[0] + north * METRE, START[1]],
      timeMs,
      accuracyM: 5,
      // Now and then the phone gives no height; the others wobble.
      altitudeM: random() < 0.03 ? null : height + (random() - 0.5) * 4,
    });
    if (track !== before) {
      tracks.push(track);
    }
  };
  fix();
  for (const part of parts) {
    for (let s = part.every; s <= part.seconds; s += part.every) {
      timeMs += part.every * 1000;
      north += part.along * part.every * (0.8 + random() * 0.4);
      height += part.rise * part.every;
      if (
        part.pause === true &&
        s === part.every * Math.floor(part.seconds / part.every / 2)
      ) {
        track = pauseTrack(track, timeMs);
        tracks.push(track);
        timeMs += 120_000;
        track = resumeTrack(track, timeMs);
        tracks.push(track);
      }
      fix();
    }
  }
  return tracks;
}

describe("the ski tour a fix at a time", () => {
  it("tells a tour with all its phases", () => {
    const tracks = tour(1, DAY);
    const whole = mountainTour(tracks[tracks.length - 1]);
    const kinds = new Set(whole?.phases.map((phase) => phase.kind));
    expect([...kinds].sort()).toEqual(["climb", "descent", "lift"]);
    expect(whole?.changes.length).toBeGreaterThan(0);
    expect(tracks[tracks.length - 1].pauses?.length).toBe(1);
  });

  it.each([1, 2, 3])("gives the same tour, fix by fix (tour %i)", (seed) => {
    const keeper = mountainTourKeeper();
    for (const track of tour(seed, DAY)) {
      expect(keeper(track)).toEqual(mountainTour(track));
    }
  });

  it("gives the same tour with the changeovers marked by hand", () => {
    const keeper = mountainTourKeeper();
    const tracks = tour(4, DAY);
    // One marked and ended at the top of the first climb, one still open.
    const ended: SkinChange = { fromMs: T0 + 1_810_000, toMs: T0 + 2_000_000 };
    tracks.forEach((track, at) => {
      const lastMs = track.fixes[track.fixes.length - 1].timeMs;
      const byHand: SkinChange[] =
        lastMs < ended.fromMs
          ? []
          : at % 50 < 10
            ? [ended, { fromMs: lastMs - 30_000, toMs: null }]
            : [ended];
      expect(keeper(track, byHand)).toEqual(mountainTour(track, byHand));
    });
  });

  it("reads again a tour begun again, or a track that lost fixes", () => {
    const keeper = mountainTourKeeper();
    const first = tour(5, DAY.slice(0, 4));
    for (const track of first) {
      keeper(track);
    }
    // Another tour, later the same day.
    for (const track of tour(6, DAY.slice(4), T0 + 9_000_000)) {
      expect(keeper(track)).toEqual(mountainTour(track));
    }
    const longer = first[first.length - 1];
    const shorter: Track = { ...longer, fixes: longer.fixes.slice(0, -30) };
    expect(keeper(shorter)).toEqual(mountainTour(shorter));
    expect(keeper(emptyTrack())).toBeNull();
  });

  it("reads each new fix of a climb alone, not the whole tour again", () => {
    const tracks = tour(7, DAY);
    const keeper = mountainTourKeeper();
    const steps = jest.spyOn(
      jest.requireActual("../navigation/trackRecorder"),
      "stepAt",
    );
    // The tour up to the last climb, then the last fixes of that climb.
    const climbing = tracks.slice(0, -120);
    for (const track of climbing.slice(0, -40)) {
      keeper(track);
    }
    steps.mockClear();
    const last = climbing.slice(-40);
    for (const track of last) {
      keeper(track);
    }
    const perFix = steps.mock.calls.length / last.length;
    steps.mockRestore();
    expect(perFix).toBeGreaterThan(0);
    expect(perFix).toBeLessThan(20);
  });
});
