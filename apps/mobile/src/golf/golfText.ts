import { decimal, t, tLater } from "../i18n";
import type { Units } from "../units/units";

/**
 * The words of a round of golf (TASK-552 part C4, ADR-0436, Annex A and
 * the texts the user approved on 2026-12-17): the score against the par,
 * the hole, the fairway.
 */

/** «+6», «−2», or «Even par». The minus is the typographic one. */
export function toParText(toPar: number): string {
  if (toPar === 0) {
    return t("Even par");
  }
  return toPar > 0 ? `+${toPar}` : `−${Math.abs(toPar)}`;
}

/** «+2,5» for an average against the par, one decimal as the app writes
 * it; «Even par» for none. */
export function averageToParText(average: number): string {
  const tenths = Math.round(average * 10) / 10;
  if (tenths === 0) {
    return t("Even par");
  }
  return `${tenths > 0 ? "+" : "−"}${decimal(Math.abs(tenths))}`;
}

/** «Hole 3». */
export function holeText(number: number): string {
  return t("Hole {number}", { number });
}

/** «Par 4», or «Set the par» when it is not known. */
export function parText(par: number | null): string {
  return par === null ? t("Set the par") : t("Par {number}", { number: par });
}

/** «9 holes», «18 holes». */
export const HOLE_COUNT_LABELS: Record<9 | 18, string> = {
  9: tLater("9 holes"),
  18: tLater("18 holes"),
};

/** The fairway marked: hit, missed, or nothing. */
export function fairwayText(hit: boolean | null): string | null {
  return hit === null ? null : hit ? t("Fairway hit") : t("Fairway missed");
}

const METRES_PER_YARD = 0.9144;

/** «142 m», or «155 yd» with miles: to the metre or yard, as golfers say
 * it (not the 10 m steps of the app's short distances). */
export function greenDistanceText(metres: number, units: Units): string {
  return units === "mi"
    ? `${Math.round(metres / METRES_PER_YARD)} yd`
    : `${Math.round(metres)} m`;
}
