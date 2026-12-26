import type { HeartReader, HeartSample } from "./heartSamples";
import {
  healthSeconds,
  lapLengthM,
  pausedSeconds,
  tracklessHeart,
  wholeMetres,
} from "./tracklessRead";

// What the form of a workout with no route reads besides the workout
// (TASK-672 part A2).

const START = Date.UTC(2026, 10, 5, 17, 0);
const END = START + 45 * 60_000;

test("Health's duration comes in seconds, whatever its unit", () => {
  expect(healthSeconds({ unit: "s", quantity: 2400 })).toBe(2400);
  expect(healthSeconds({ unit: "min", quantity: 40 })).toBe(2400);
  expect(healthSeconds({ unit: "hr", quantity: 1 })).toBe(3600);
});

test("a duration that is not a time is none", () => {
  expect(healthSeconds(undefined)).toBeNull();
  expect(healthSeconds({ unit: "m", quantity: 10 })).toBeNull();
  expect(healthSeconds({ unit: "s", quantity: Number.NaN })).toBeNull();
  expect(healthSeconds({ unit: "s", quantity: -1 })).toBeNull();
  expect(healthSeconds(2400)).toBeNull();
});

test("the pool is Health's lap length, in metres", () => {
  expect(lapLengthM({ HKLapLength: { unit: "m", quantity: 25 } })).toBe(25);
  // 25 yd, to the centimetre as the API keeps a pool.
  expect(lapLengthM({ HKLapLength: { unit: "yd", quantity: 25 } })).toBe(22.86);
  expect(lapLengthM({ HKLapLength: { unit: "ft", quantity: 82 } })).toBe(24.99);
});

test("without a lap length there is no pool", () => {
  expect(lapLengthM(undefined)).toBeNull();
  expect(lapLengthM({})).toBeNull();
  expect(lapLengthM({ HKLapLength: 25 })).toBeNull();
  expect(lapLengthM({ HKLapLength: { unit: "m", quantity: 0 } })).toBeNull();
  expect(lapLengthM({ HKLapLength: { unit: "kcal", quantity: 25 } })).toBeNull();
});

test("the pauses are the time between start and end less Health's duration", () => {
  expect(pausedSeconds(START, END, 40 * 60)).toBe(300);
  expect(pausedSeconds(START, END, 40 * 60 + 0.4)).toBe(300);
  expect(pausedSeconds(START, END, 45 * 60)).toBe(0);
});

test("no duration, or one longer than the workout, is no pause", () => {
  expect(pausedSeconds(START, END, null)).toBe(0);
  expect(pausedSeconds(START, END, 50 * 60)).toBe(0);
});

test("the pauses are never the whole workout", () => {
  expect(pausedSeconds(START, END, 0)).toBe(45 * 60 - 1);
});

test("the metres are whole, 0 without any", () => {
  expect(wholeMetres(5012.6)).toBe(5013);
  expect(wholeMetres(null)).toBe(0);
  expect(wholeMetres(-3)).toBe(0);
  expect(wholeMetres(Number.NaN)).toBe(0);
});

function reader(
  samples: HeartSample[],
  changes: Partial<HeartReader> = {},
): HeartReader {
  return {
    store: "apple",
    available: async () => true,
    ask: jest.fn(async () => {}),
    samples: jest.fn(async () => samples),
    ...changes,
  };
}

test("the heart rate is the average and the maximum of the workout's time", async () => {
  const heart = reader([
    { fromMs: START + 1000, toMs: START + 1000, bpm: 100 },
    { fromMs: START + 2000, toMs: START + 2000, bpm: 140 },
    // After its end: not the workout's.
    { fromMs: END + 1000, toMs: END + 1000, bpm: 190 },
  ]);
  expect(await tracklessHeart(heart, START, END)).toEqual({ avgBpm: 120, maxBpm: 140 });
  expect(heart.ask).toHaveBeenCalledTimes(1);
  expect(heart.samples).toHaveBeenCalledWith(START, END);
});

test("no reader, no health store, no readings: no heart rate", async () => {
  expect(await tracklessHeart(null, START, END)).toBeNull();
  expect(await tracklessHeart(reader([]), START, END)).toBeNull();
  const none = reader([], { available: async () => false });
  expect(await tracklessHeart(none, START, END)).toBeNull();
  expect(none.ask).not.toHaveBeenCalled();
});

test("a reader that fails gives no heart rate", async () => {
  const asking = reader([], {
    ask: async () => {
      throw new Error("no sheet");
    },
  });
  expect(await tracklessHeart(asking, START, END)).toBeNull();
  const reading = reader([], {
    samples: async () => {
      throw new Error("no readings");
    },
  });
  expect(await tracklessHeart(reading, START, END)).toBeNull();
});
