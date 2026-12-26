import { beat, beats, evenly } from "./rhythm";

// What repeats in a series (TASK-627).

const wave = (perMinute: number, hz = 25, seconds = 8) =>
  Array.from({ length: seconds * hz }, (_, index) =>
    Math.sin((2 * Math.PI * perMinute * index) / hz / 60),
  );

test("values at regular moments, in proportion between two samples", () => {
  expect(evenly([0, 10, 40], [0, 1, 2], 2)).toEqual([0, 5, 10, 25, 40]);
  expect(evenly([7], [3], 25)).toEqual([7]);
  expect(evenly([], [], 25)).toEqual([]);
});

test("a wave: its repeats a minute, between two samples too", () => {
  for (const perMinute of [45, 72, 90, 97, 118]) {
    const found = beat(wave(perMinute), 25, 0.4, 1.6, 0.5);
    expect(found).not.toBeNull();
    expect(Math.abs((found?.perMinute ?? 0) - perMinute)).toBeLessThan(1.5);
    expect(found?.strength ?? 0).toBeGreaterThan(0.9);
  }
});

test("a wave with a strong half-period in it is still read whole", () => {
  const values = wave(60).map((value, index) => value + 0.6 * wave(120)[index]);
  const found = beat(values, 25, 0.4, 1.6, 0.5);
  expect(Math.abs((found?.perMinute ?? 0) - 60)).toBeLessThan(1.5);
});

test("nothing that repeats: no beat", () => {
  // A ramp, a flat line, and steps of no fixed length.
  expect(
    beat(
      wave(90).map((_, index) => index),
      25,
      0.4,
      1.6,
      0.5,
    ),
  ).toBeNull();
  expect(
    beat(
      wave(90).map(() => 3),
      25,
      0.4,
      1.6,
      0.5,
    ),
  ).toBeNull();
  let seed = 7;
  const noise = wave(90).map(() => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - 0.5;
  });
  expect(beat(noise, 25, 0.4, 1.6, 0.5)).toBeNull();
  // Too short for two periods.
  expect(beat(wave(90).slice(0, 20), 25, 0.4, 1.6, 0.5)).toBeNull();
});

test("a rhythm for half the time: its beat, and the share", () => {
  const times = Array.from({ length: 60 * 25 + 1 }, (_, index) => index / 25);
  const values = times.map((t) => (t < 30 ? Math.sin(2 * Math.PI * 1.5 * t) : 0));
  const found = beats(values, times, {
    windowS: 8,
    minPeriodS: 0.4,
    maxPeriodS: 1.6,
    minStrength: 0.5,
  });
  expect(found.perMinute).toBeGreaterThan(88.5);
  expect(found.perMinute).toBeLessThan(91.5);
  expect(found.share).toBeGreaterThan(0.4);
  expect(found.share).toBeLessThan(0.65);
  expect(
    beats([], [], { windowS: 8, minPeriodS: 0.4, maxPeriodS: 1.6, minStrength: 0.5 }),
  ).toEqual({ perMinute: 0, share: 0 });
});
