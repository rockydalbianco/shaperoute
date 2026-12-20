/**
 * The plates per side (TASK-623 part A, the user's choices of 2026-12-18):
 * the weight less the bar, halved, made of the fewest plates the gym has;
 * a weight they cannot make shows the nearest one under it («≈»); the bar
 * alone is «Just the bar»; under the bar there is nothing to load.
 */
import { BARBELL_EXERCISES, isBarbell } from "./barbellExercises";
import { GYM_EXERCISES } from "./catalog";
import { BARS, loadOf, PLATES, plateUnit, sidePlates } from "./plates";

describe("the plates of one side", () => {
  it("are the largest first, in kg", () => {
    expect(sidePlates(32.5, PLATES.kg)).toEqual([25, 5, 2.5]);
    expect(sidePlates(41.25, PLATES.kg)).toEqual([25, 15, 1.25]);
    expect(sidePlates(100, PLATES.kg)).toEqual([25, 25, 25, 25]);
  });

  it("are the largest first, in lb", () => {
    expect(sidePlates(45, PLATES.lb)).toEqual([45]);
    expect(sidePlates(67.5, PLATES.lb)).toEqual([45, 10, 10, 2.5]);
    expect(sidePlates(92.5, PLATES.lb)).toEqual([45, 45, 2.5]);
  });

  it("use the plates left on, the fewest of them, even when the largest first would miss", () => {
    // No 10 and no 5: 30 is 15 + 15, not 20 and a missing 10.
    expect(sidePlates(30, [20, 15])).toEqual([15, 15]);
    expect(sidePlates(30, [25, 20, 15, 2.5, 1.25])).toEqual([15, 15]);
  });

  it("make the most of a side they cannot make, never more", () => {
    expect(sidePlates(20.5, PLATES.kg)).toEqual([20]);
    expect(sidePlates(1, PLATES.kg)).toEqual([]);
    expect(sidePlates(12, [5])).toEqual([5, 5]);
  });

  it("are none with no plate on, or nothing to load", () => {
    expect(sidePlates(20, [])).toEqual([]);
    expect(sidePlates(0, PLATES.kg)).toEqual([]);
    expect(sidePlates(-5, PLATES.kg)).toEqual([]);
  });
});

describe("the load of a set", () => {
  it("is the plates per side on a 20 kg bar, the fewest plates: 85 kg is 25 + 5 + 2.5", () => {
    expect(loadOf(85, 20, PLATES.kg)).toEqual({
      kind: "plates",
      plates: [25, 5, 2.5],
      exact: true,
    });
    expect(loadOf(80, 20, [20, 10, 2.5])).toEqual({
      kind: "plates",
      plates: [20, 10],
      exact: true,
    });
  });

  it("is the plates per side on a 45 lb bar: 225 lb is two 45s", () => {
    expect(loadOf(225, 45, PLATES.lb)).toEqual({
      kind: "plates",
      plates: [45, 45],
      exact: true,
    });
  });

  it("is the nearest under it, marked, when the plates cannot make it", () => {
    expect(loadOf(61, 20, PLATES.kg)).toEqual({
      kind: "plates",
      plates: [20],
      exact: false,
    });
  });

  it("is the bar alone when the weight is the bar, «≈» when a bit more", () => {
    expect(loadOf(20, 20, PLATES.kg)).toEqual({ kind: "bar", exact: true });
    expect(loadOf(21, 20, PLATES.kg)).toEqual({ kind: "bar", exact: false });
    expect(loadOf(45, 45, PLATES.lb)).toEqual({ kind: "bar", exact: true });
  });

  it("is nothing under the bar or without a weight", () => {
    expect(loadOf(15, 20, PLATES.kg)).toBeNull();
    expect(loadOf(0, 20, PLATES.kg)).toBeNull();
    expect(loadOf(Number.NaN, 20, PLATES.kg)).toBeNull();
  });

  it("follows the bar chosen", () => {
    expect(loadOf(35, 15, PLATES.kg)).toEqual({
      kind: "plates",
      plates: [10],
      exact: true,
    });
    expect(loadOf(35, 10, PLATES.kg)).toEqual({
      kind: "plates",
      plates: [10, 2.5],
      exact: true,
    });
  });
});

describe("the bars, the plates and their unit", () => {
  it("start at 20 kg and 45 lb, and the plates go largest first", () => {
    expect(BARS.kg[0]).toBe(20);
    expect(BARS.lb[0]).toBe(45);
    for (const plates of [PLATES.kg, PLATES.lb]) {
      expect([...plates].sort((a, b) => b - a)).toEqual(plates);
    }
  });

  it("are in lb with «Miles», in kg otherwise", () => {
    expect(plateUnit("mi")).toBe("lb");
    expect(plateUnit("km")).toBe("kg");
  });
});

describe("the barbell exercises", () => {
  it("are the 14 approved, all in the catalog, all with a weight", () => {
    expect(BARBELL_EXERCISES.size).toBe(14);
    const byKey = new Map(GYM_EXERCISES.map((e) => [e.key, e]));
    for (const key of BARBELL_EXERCISES) {
      expect(byKey.get(key)?.kind).toBe("load");
    }
    expect(isBarbell("bench_press")).toBe(true);
    expect(isBarbell("smith_squat")).toBe(false);
    expect(isBarbell("dumbbell_curl")).toBe(false);
  });
});
