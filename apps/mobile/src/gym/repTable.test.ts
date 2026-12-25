import { weightIn, weightKgOf, weightLabel } from "../body/bodyUnits";
import type { Units } from "../units/units";
import { estimated1rm } from "./exerciseHistory";
import { type RepRow, repTable, TABLE_REPS } from "./repTable";

// TASK-640: «For reps», what an estimated max means at fewer or more reps.

/** The rows as they are read. */
function read(rows: readonly RepRow[], units: Units): string[] {
  return rows.map((row) => `${row.reps} × ${weightLabel(row.kg, units)}`);
}

test("a max of 96.25 kg, by the plates one loads", () => {
  const rows = repTable(96.25, "km", true);
  expect(read(rows, "km")).toEqual([
    "1 × 96.3 kg",
    "3 × 87.5 kg",
    "5 × 82.5 kg",
    "8 × 75 kg",
    "10 × 72.5 kg",
    "12 × 70 kg",
  ]);
  // The estimate's own share, not that of the weight rounded.
  expect(rows.map((row) => row.percent)).toEqual([100, 91, 86, 79, 75, 71]);
});

test("one rep is the max itself, to the gram: the number written over the table", () => {
  for (const maxKg of [16.67, 41.3, 96.25, 101.33]) {
    expect(repTable(maxKg, "km", true)[0]).toEqual({
      reps: 1,
      kg: maxKg,
      percent: 100,
    });
  }
});

test("in pounds, by 5 lb", () => {
  expect(read(repTable(weightKgOf(225, "mi"), "mi", true), "mi")).toEqual([
    "1 × 225 lb",
    "3 × 205 lb",
    "5 × 195 lb",
    "8 × 180 lb",
    "10 × 170 lb",
    "12 × 160 lb",
  ]);
});

test("a light max goes by half a kilogram, or one pound: its rows differ", () => {
  expect(read(repTable(10, "km", false), "km")).toEqual([
    "1 × 10 kg",
    "3 × 9 kg",
    "5 × 8.5 kg",
    "8 × 8 kg",
    "10 × 7.5 kg",
    "12 × 7 kg",
  ]);
  expect(read(repTable(weightKgOf(45, "mi"), "mi", false), "mi")).toEqual([
    "1 × 45 lb",
    "3 × 41 lb",
    "5 × 39 lb",
    "8 × 36 lb",
    "10 × 34 lb",
    "12 × 32 lb",
  ]);
  // From 40 kg up, the whole step again.
  expect(read(repTable(40, "km", false), "km")).toEqual([
    "1 × 40 kg",
    "3 × 37.5 kg",
    "5 × 35 kg",
    "8 × 32.5 kg",
    "10 × 30 kg",
    "12 × 27.5 kg",
  ]);
});

test("the barbell keeps to its plates, light or not", () => {
  expect(read(repTable(35, "km", true), "km").slice(0, 4)).toEqual([
    "1 × 35 kg",
    "3 × 32.5 kg",
    "5 × 30 kg",
    "8 × 27.5 kg",
  ]);
});

test("no weight over the max, none that grows with the reps, none of zero", () => {
  for (const units of ["km", "mi"] as const) {
    for (const barbell of [true, false]) {
      for (let maxKg = 0.5; maxKg <= 300; maxKg += 0.37) {
        const kgs = repTable(maxKg, units, barbell).map((row) => row.kg);
        expect(kgs.every((kg) => kg > 0 && kg <= maxKg)).toBe(true);
        expect([...kgs].sort((a, b) => b - a)).toEqual(kgs);
      }
    }
  }
});

test("a max under the smallest step has no table", () => {
  expect(repTable(0.4, "km", false)).toEqual([]);
  expect(repTable(2, "km", true)).toEqual([]);
  expect(repTable(0, "km", false)).toEqual([]);
});

test("the set that made the max comes back at its own reps", () => {
  for (const units of ["km", "mi"] as const) {
    const step = units === "mi" ? 5 : 2.5;
    for (const reps of TABLE_REPS) {
      for (let typed = step; typed <= 80 * step; typed += step) {
        // As the API answers it, to the hundredth.
        const maxKg =
          Math.round(estimated1rm(weightKgOf(typed, units), reps) * 100) / 100;
        const row = repTable(maxKg, units, true).find((one) => one.reps === reps);
        expect(row === undefined ? null : weightIn(row.kg, units)).toBe(typed);
      }
    }
  }
});
