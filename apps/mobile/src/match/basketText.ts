import { t, tLater } from "../i18n";
import {
  type BasketKind,
  basketMinuteOf,
  type BasketPosition,
  type BasketUnderWay,
} from "./basketState";

/**
 * The words of a basketball match (TASK-552 part D2b, part 0 choices 4 and
 * 6, Annex A): the six taps, the five positions, the quarter.
 */

export const BASKET_LABELS: Record<BasketKind, string> = {
  two: tLater("2 points"),
  three: tLater("3 points"),
  free_throw: tLater("Free throw"),
  rebound: tLater("Rebound"),
  assist: tLater("Assist"),
  foul: tLater("Foul"),
};

export const BASKET_SIGNS: Record<BasketKind, string> = {
  two: "🏀",
  three: "🎯",
  free_throw: "☝️",
  rebound: "🙌",
  assist: "🤝",
  foul: "✋",
};

export const BASKET_POSITION_LABELS: Record<BasketPosition, string> = {
  point_guard: tLater("Point guard"),
  shooting_guard: tLater("Shooting guard"),
  small_forward: tLater("Small forward"),
  power_forward: tLater("Power forward"),
  center: tLater("Center"),
};

/** «Q2». */
export function quarterText(number: number): string {
  return t("Q{number}", { number });
}

/** «🏀 2 points Q1 3'» for a tap with its time; without one, the tap alone. */
export function basketTapText(
  match: BasketUnderWay,
  event: { kind: BasketKind; atMs: number | null },
): string {
  const tap = `${BASKET_SIGNS[event.kind]} ${t(BASKET_LABELS[event.kind])}`;
  const at = basketMinuteOf(match, event.atMs);
  return at === null ? tap : `${tap} ${quarterText(at.quarter)} ${at.minute}'`;
}
