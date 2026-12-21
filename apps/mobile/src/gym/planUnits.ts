import { weightIn, weightLabel, weightUnit } from "../body/bodyUnits";
import { decimal } from "../i18n";
import { METRES_PER_MILE } from "../units/format";
import { appUnits, type Units } from "../units/units";

/**
 * How the plans write their weights and distances (TASK-539 part C, the
 * user's choice of 2026-12-04): in the units of «Settings», as the workout
 * itself does, kilograms and kilometres or pounds and miles. Only on the
 * screen: a plan keeps its kilograms and metres. The metres climbed stay
 * metres, as on a run.
 */

/** «65 kg», «143,3 lb»: a plan's load. */
export function planWeight(kg: number, units: Units = appUnits()): string {
  return weightLabel(kg, units);
}

/** «65», «143,3»: a plan's load without its unit, as the boxes of the
 * plan's table write it under a «kg» or «lb» heading. */
export function planWeightNumber(kg: number, units: Units = appUnits()): string {
  const value = weightIn(kg, units);
  return Number.isInteger(value) ? String(value) : decimal(value, 1);
}

/** «kg» or «lb»: the unit of a plan's loads. */
export function planWeightUnit(units: Units = appUnits()): "kg" | "lb" {
  return weightUnit(units);
}

/** «+2,5 kg», «+5,5 lb»: what a week adds. */
export function planWeightStep(kg: number, units: Units = appUnits()): string {
  return `+${planWeight(kg, units)}`;
}

/** «21,1 km», «13,1 mi», «800 m»: a plan's distance, to a tenth; under a
 * kilometre in metres with both units, as a plan's short swims are. */
export function planDistance(metres: number, units: Units = appUnits()): string {
  if (metres < 1000) {
    return `${Math.round(metres)} m`;
  }
  const value =
    Math.round((metres / (units === "mi" ? METRES_PER_MILE : 1000)) * 10) / 10;
  return `${Number.isInteger(value) ? String(value) : decimal(value)} ${units}`;
}

/** The miles a stepper of `stepM` metres moves by, with miles: the nearest
 * of a tenth, half a mile and a mile. */
function milesStep(stepM: number): number {
  const miles = stepM / METRES_PER_MILE;
  return [0.1, 0.5, 1].reduce((best, one) =>
    Math.abs(one - miles) < Math.abs(best - miles) ? one : best,
  );
}

/** The distance one touch of «−» (`by` −1) or «+» (`by` 1) gives: `stepM`
 * metres away with kilometres; with miles, the next round step of miles, so
 * the stepper reads «6,5 mi», «7 mi» and not «6,8 mi»; the step starts
 * from the miles as they are shown. */
export function steppedPlanDistance(
  metres: number,
  stepM: number,
  by: 1 | -1,
  units: Units = appUnits(),
): number {
  if (units === "km") {
    return metres + by * stepM;
  }
  const step = milesStep(stepM);
  // From the miles shown, to a tenth (TASK-560 A): 12 km reads «7.5 mi»,
  // so «+» gives 8 mi and not 7.5 mi again.
  const miles = Math.round((metres / METRES_PER_MILE) * 10) / 10;
  const next =
    by > 0
      ? Math.floor(miles / step + 1e-9) * step + step
      : Math.ceil(miles / step - 1e-9) * step - step;
  return Math.round(next * METRES_PER_MILE);
}
