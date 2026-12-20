import { decimal } from "../i18n";
import type { Units } from "../units/units";

/**
 * Body measurements in the app's units (TASK-624): centimetres with
 * kilometres, inches with miles, as weight and height (bodyUnits.ts). The
 * phone keeps centimetres, as typed and unrounded, so going back and forth
 * between the units shows the same number again.
 */

const CM_PER_IN = 2.54;

function tenths(value: number): number {
  return Math.round(value * 10) / 10;
}

/** A length in `units`, to a tenth: centimetres, or inches with miles. */
export function lengthIn(cm: number, units: Units): number {
  return tenths(units === "mi" ? cm / CM_PER_IN : cm);
}

/** The centimetres of a length typed in `units`. */
export function lengthCmOf(value: number, units: Units): number {
  return units === "mi" ? value * CM_PER_IN : value;
}

/** «cm» or «in». */
export function lengthUnit(units: Units): "cm" | "in" {
  return units === "mi" ? "in" : "cm";
}

function number(value: number): string {
  return Number.isInteger(value) ? String(value) : decimal(value, 1);
}

/** The length as the app shows it: «82.5 cm», «32.5 in», with the comma
 * where the app's language writes one («82,5 cm»). */
export function lengthLabel(cm: number, units: Units): string {
  return `${number(lengthIn(cm, units))} ${lengthUnit(units)}`;
}

/** A change of length with its sign: «+1.5 cm», «−3 cm», «0 cm». The minus
 * is the typographic one, as in the weight's change. */
export function signedLength(cm: number, units: Units): string {
  const value = lengthIn(cm, units);
  if (value === 0) {
    return `0 ${lengthUnit(units)}`;
  }
  const sign = value > 0 ? "+" : "−";
  return `${sign}${number(Math.abs(value))} ${lengthUnit(units)}`;
}
