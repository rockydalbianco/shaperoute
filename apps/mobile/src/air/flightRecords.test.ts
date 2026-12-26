import type { FlightBest, FlightBests } from "../api/flightBests";
import {
  addFix,
  emptyTrack,
  pauseTrack,
  resumeTrack,
  type Track,
} from "../navigation/trackRecorder";
import { bestsAmong, countedByApi, flownFlight, recordsBeaten } from "./flightRecords";

// TASK-665: the records of the air a flight beat, by the numbers the API
// will keep for «Your best flights».

const METRE = 1 / 111_195;
const NONE: FlightBests = {
  highest: null,
  longest: null,
  farthest: null,
  fastest: null,
};

function best(value: number, id = "7c2e91a4b05d3f68"): FlightBest {
  return { id, started_at: "2026-11-08T09:12:04Z", value };
}

/** Due north at `mps` from `fromS` to `toS`, a fix every two seconds. */
function north(track: Track, fromS: number, toS: number, metres = 0, mps = 10): Track {
  let next = track;
  for (let s = fromS; s <= toS; s += 2) {
    next = addFix(next, {
      point: [45.73 + (metres + mps * (s - fromS)) * METRE, 10.83],
      timeMs: s * 1000,
      accuracyM: 5,
      altitudeM: 1500,
    });
  }
  return next;
}

test("a flight's numbers, as the API keeps them: whole seconds and metres", () => {
  const flight = flownFlight(north(emptyTrack(), 0, 100), 1500, 10.123_4);
  expect(flight?.bests.highest?.value).toBe(1500);
  expect(flight?.bests.longest?.value).toBe(100);
  expect(flight?.bests.farthest?.value).toBe(1000);
  expect(flight?.bests.fastest?.value).toBe(10.12);
  // One flight, one key: the one it is saved with.
  expect(flight?.id).toMatch(/^[0-9a-f]{16}$/);
  expect(flight?.bests.highest?.id).toBe(flight?.id);
});

test("a pause is no time of the flight", () => {
  let track = north(emptyTrack(), 0, 100);
  track = resumeTrack(pauseTrack(track, 100_000), 160_000);
  track = north(track, 160, 200, 1000);
  expect(flownFlight(track, 1500, 10)?.bests.longest?.value).toBe(140);
});

test("a glide faster than the API believes, at the end, is not counted", () => {
  const slow = north(emptyTrack(), 0, 100);
  const track = north(slow, 102, 160, 1028, 14);
  expect(track.distanceM).toBeCloseTo(1840, 0);
  // The API ends the flight before it (track_score.py clean_track).
  expect(countedByApi(track)).toEqual({ metres: 1000, seconds: 100 });
  // The first fix of the glide is over the limit from the last one kept, and
  // so is every one after it.
  expect(flownFlight(track, 1500, 14)?.bests.farthest?.value).toBe(1000);
});

test("what is not known, or zero, is no number; no flight without a fix", () => {
  const still = flownFlight(north(emptyTrack(), 0, 0), null, 0);
  expect(still?.bests).toEqual(NONE);
  expect(flownFlight(emptyTrack(), 1500, 10)).toBeNull();
});

test("the best of each kind among more flights, one's own left out", () => {
  const api: FlightBests = { ...NONE, highest: best(1700), longest: best(360, "own") };
  const today: FlightBests = { ...NONE, highest: best(1900, "b"), fastest: best(9) };
  expect(bestsAmong([api, today], "own")).toEqual({
    highest: best(1900, "b"),
    longest: null,
    farthest: null,
    fastest: best(9),
  });
  expect(bestsAmong([], "own")).toEqual(NONE);
});

describe("the records beaten", () => {
  const now: FlightBests = {
    highest: best(1800, "now"),
    longest: best(420, "now"),
    farthest: best(4440, "now"),
    fastest: best(12, "now"),
  };

  test("each with the value it will have in «Your best flights»", () => {
    const before = {
      highest: best(1700),
      longest: best(360),
      farthest: best(4000),
      fastest: best(11),
    };
    expect(recordsBeaten(now, before, "km").map((row) => [row.key, row.value])).toEqual(
      [
        ["highest", "1800 m"],
        ["longest", "7:00"],
        ["farthest", "4.44 km"],
        ["fastest", "43.2 km/h"],
      ],
    );
    // Heights in metres with miles too, as in flight.
    expect(recordsBeaten(now, before, "mi").map((row) => row.value)).toEqual([
      "1800 m",
      "7:00",
      "2.76 mi",
      "26.8 mph",
    ]);
  });

  test("not the same number, nor one that only reads the same", () => {
    const before = {
      highest: best(1800),
      longest: best(419),
      farthest: best(4438),
      fastest: best(11.99),
    };
    expect(recordsBeaten(now, before, "km").map((row) => row.key)).toEqual(["longest"]);
  });

  test("none is lower, none has nothing before it", () => {
    expect(recordsBeaten(now, NONE, "km")).toEqual([]);
    const higher = { ...NONE, highest: best(2341), farthest: best(38_410.5) };
    expect(recordsBeaten(now, higher, "km")).toEqual([]);
  });
});
