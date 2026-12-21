import type { Units } from "../units/units";

/**
 * The plates to load on each side of a barbell (TASK-623 part A, choices
 * of the user of 2026-12-18): the weight typed for a set, less the bar,
 * halved, made of the plates the gym has, in the unit of «Settings» (kg,
 * or lb with «Miles»). A weight the plates cannot make shows the nearest
 * one under it, marked «≈»; the bar alone is «Just the bar»; under the bar
 * there is nothing to load.
 */

/** The bars to choose from, in kg or lb: the first is where one starts. */
export const BARS: Readonly<Record<"kg" | "lb", readonly number[]>> = {
  kg: [20, 15, 10],
  lb: [45, 35, 25],
};

/** The plates of a gym, largest first: all on until one is turned off. */
export const PLATES: Readonly<Record<"kg" | "lb", readonly number[]>> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
  lb: [45, 35, 25, 10, 5, 2.5],
};

/** «kg» with kilometres, «lb» with miles. */
export function plateUnit(units: Units): "kg" | "lb" {
  return units === "mi" ? "lb" : "kg";
}

/** What the line under the weight says. */
export type Load =
  /** The bar and nothing on it; `exact` false when the weight is a bit more. */
  | { kind: "bar"; exact: boolean }
  /** The plates of one side, largest first; `exact` false for «≈». */
  | { kind: "plates"; plates: readonly number[]; exact: boolean };

// Plates are counted in hundredths, so 1.25 and 2.5 add up exactly.
const HUNDREDTHS = 100;

function hundredths(value: number): number {
  return Math.round(value * HUNDREDTHS);
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * The fewest plates that make the most of `side` without going over it,
 * largest first. Every plate can be used as many times as needed.
 */
export function sidePlates(side: number, plates: readonly number[]): number[] {
  const kinds = [...new Set(plates.map(hundredths).filter((p) => p > 0))].sort(
    (a, b) => b - a,
  );
  const target = hundredths(side);
  if (kinds.length === 0 || target <= 0) {
    return [];
  }
  // Counted in steps of the plates' common divisor: a few hundred at most.
  const unit = kinds.reduce(gcd);
  const steps = Math.floor(target / unit);
  const sizes = kinds.map((p) => p / unit);
  // fewest[v]: the fewest plates that make v steps exactly (Infinity: none).
  const fewest = new Array<number>(steps + 1).fill(Infinity);
  fewest[0] = 0;
  for (let v = 1; v <= steps; v += 1) {
    for (const size of sizes) {
      if (size <= v && fewest[v - size] + 1 < fewest[v]) {
        fewest[v] = fewest[v - size] + 1;
      }
    }
  }
  let v = steps;
  while (fewest[v] === Infinity) {
    v -= 1;
  }
  const out: number[] = [];
  while (v > 0) {
    // The largest plate that still leads to the fewest.
    const size = sizes.find((s) => s <= v && fewest[v - s] === fewest[v] - 1);
    if (size === undefined) {
      break;
    }
    out.push((size * unit) / HUNDREDTHS);
    v -= size;
  }
  return out;
}

/**
 * The load of a set of `total` on a bar of `bar`, with `plates` (all in the
 * same unit); null when there is nothing to load: under the bar, or no
 * weight.
 */
export function loadOf(
  total: number,
  bar: number,
  plates: readonly number[],
): Load | null {
  if (!Number.isFinite(total) || total <= 0 || hundredths(total) < hundredths(bar)) {
    return null;
  }
  const side = (total - bar) / 2;
  const chosen = sidePlates(side, plates);
  const loaded = chosen.reduce((sum, plate) => sum + hundredths(plate), 0);
  const exact = loaded * 2 === hundredths(total) - hundredths(bar);
  return chosen.length === 0
    ? { kind: "bar", exact }
    : { kind: "plates", plates: chosen, exact };
}
