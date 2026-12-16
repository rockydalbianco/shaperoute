import type { Units } from "../units/units";
import { isLocalDay, type LocalDay } from "./localDay";

/**
 * Water in the diary (TASK-611, the user's choices of 2026-12-16, under
 * ADR-0397): «+ 1 glass» adds a glass of the size the user picked, «−»
 * takes the day's last one away, and the day shows its total. A target is
 * there only when the user writes one: MuW never proposes one, nor a
 * reminder to drink.
 *
 * Everything is kept in millilitres. With miles the app shows US fluid
 * ounces, and its glasses are whole ounces: two glasses of 8 fl oz show
 * 16 fl oz, not a rounded 17.
 */

/** Millilitres in a US fluid ounce. */
export const ML_PER_FL_OZ = 29.5735295625;

/** The glasses offered, in the units' own numbers, smallest first; the same
 * place in both lists is the same glass. */
const GLASSES: { readonly [U in Units]: readonly number[] } = {
  km: [150, 200, 250, 330, 500],
  mi: [5, 6, 8, 12, 16],
};

/** The place of the glass «+ 1 glass» adds until the user picks another:
 * 250 ml, or 8 fl oz. */
export const FIRST_GLASS = 2;

/** How many glasses there are to pick from. */
export const GLASS_COUNT = GLASSES.km.length;

/** The most water a target can be: 10 litres. */
export const TARGET_ML = { min: 1, max: 10000 } as const;

/** What is kept on the phone. */
export type Water = {
  /** The place of the glass picked, 0 to GLASS_COUNT − 1. */
  glass: number;
  /** «My daily water», written by the user; null with none. */
  target: number | null;
  /** The glasses of each day with any, in millilitres, in the order they
   * were added. */
  days: { readonly [day: LocalDay]: readonly number[] };
};

export const NO_WATER: Water = { glass: FIRST_GLASS, target: null, days: {} };

/** «ml» or «fl oz»: written the same in every language. */
export function waterUnit(units: Units): "ml" | "fl oz" {
  return units === "mi" ? "fl oz" : "ml";
}

/** The glass at `place`, in millilitres. */
export function glassMl(place: number, units: Units): number {
  const size = GLASSES[units][placeOf(place)];
  return units === "mi" ? size * ML_PER_FL_OZ : size;
}

/** «250 ml», «8 fl oz». */
export function glassText(place: number, units: Units): string {
  return `${GLASSES[units][placeOf(place)]} ${waterUnit(units)}`;
}

/** `millilitres` as a whole number in `units`. */
export function amountIn(millilitres: number, units: Units): number {
  return Math.round(units === "mi" ? millilitres / ML_PER_FL_OZ : millilitres);
}

/** «1250 ml», «40 fl oz». */
export function amountText(millilitres: number, units: Units): string {
  return `${amountIn(millilitres, units)} ${waterUnit(units)}`;
}

/** The millilitres of a target typed in `units`; null when it is no
 * number or out of range. */
export function targetMlOf(typed: number | null, units: Units): number | null {
  if (typed === null || !Number.isFinite(typed)) {
    return null;
  }
  const ml = units === "mi" ? typed * ML_PER_FL_OZ : typed;
  return ml >= TARGET_ML.min && ml <= TARGET_ML.max ? ml : null;
}

/** The water of `day`, in millilitres; 0 for a day with none. */
export function dayMl(water: Water, day: LocalDay): number {
  return (water.days[day] ?? []).reduce((all, ml) => all + ml, 0);
}

/** How many glasses `day` has. */
export function glassesOn(water: Water, day: LocalDay): number {
  return water.days[day]?.length ?? 0;
}

/** `water` with a glass of `ml` more on `day`. */
export function withGlass(water: Water, day: LocalDay, ml: number): Water {
  if (!isLocalDay(day) || !(ml > 0)) {
    return water;
  }
  return { ...water, days: { ...water.days, [day]: [...(water.days[day] ?? []), ml] } };
}

/** `water` with the last glass of `day` taken away; a day with none left
 * leaves the file. */
export function withoutGlass(water: Water, day: LocalDay): Water {
  const glasses = water.days[day];
  if (glasses === undefined || glasses.length === 0) {
    return water;
  }
  const days: { [key: LocalDay]: readonly number[] } = { ...water.days };
  if (glasses.length === 1) {
    delete days[day];
  } else {
    days[day] = glasses.slice(0, -1);
  }
  return { ...water, days };
}

/** How full the bar under the total is, 0 to 1; null without a target. */
export function shareOfTarget(
  millilitres: number,
  target: number | null,
): number | null {
  if (target === null) {
    return null;
  }
  return Math.min(1, Math.max(0, millilitres / target));
}

function placeOf(place: number): number {
  return Number.isInteger(place) && place >= 0 && place < GLASS_COUNT
    ? place
    : FIRST_GLASS;
}

/** What of `data` is the water kept: what does not read is left out. */
export function waterFrom(data: unknown): Water {
  if (typeof data !== "object" || data === null) {
    return NO_WATER;
  }
  const raw = data as Record<string, unknown>;
  const glass = typeof raw.glass === "number" ? placeOf(raw.glass) : FIRST_GLASS;
  const target =
    typeof raw.target === "number" &&
    raw.target >= TARGET_ML.min &&
    raw.target <= TARGET_ML.max
      ? raw.target
      : null;
  const days: { [key: LocalDay]: readonly number[] } = {};
  if (typeof raw.days === "object" && raw.days !== null) {
    for (const [day, glasses] of Object.entries(raw.days as Record<string, unknown>)) {
      if (!isLocalDay(day) || !Array.isArray(glasses)) {
        continue;
      }
      const kept = glasses.filter(
        (ml): ml is number =>
          typeof ml === "number" &&
          Number.isFinite(ml) &&
          ml > 0 &&
          ml <= TARGET_ML.max,
      );
      if (kept.length > 0) {
        days[day] = kept;
      }
    }
  }
  return { glass, target, days };
}
