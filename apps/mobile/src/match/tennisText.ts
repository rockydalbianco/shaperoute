import type { CourtFormat, CourtMatchRow } from "@shaperoute/shared-types";

import { t, tLater } from "../i18n";
import { matchLine } from "./matchStats";
import {
  type PadelSide,
  setsLine,
  type TennisKind,
  tennisMinuteOf,
  tennisPointOf,
  type TennisSide,
  type TennisUnderWay,
} from "./tennisState";

/**
 * The words of a match of tennis or padel (TASK-552 part H2b, part 0
 * choice 1 bis, Annex A, the user's yes of 2026-12-12): the four taps, the
 * format, the side, the set. «Winner» is already «Vincitore» in the app
 * (a contest's), so the tap is «Winning shot»; the side of padel is the
 * «Left side» / «Right side» the app already has.
 */

export const TENNIS_LABELS: Record<TennisKind, string> = {
  ace: tLater("Ace"),
  double_fault: tLater("Double fault"),
  winner: tLater("Winning shot"),
  error: tLater("Error"),
};

export const TENNIS_SIGNS: Record<TennisKind, string> = {
  ace: "🎯",
  double_fault: "2️⃣",
  winner: "⚡",
  error: "🤦",
};

export const FORMAT_TEXT: Record<CourtFormat, string> = {
  singles: tLater("Singles"),
  doubles: tLater("Doubles"),
};

export const SIDE_TEXT: Record<PadelSide, string> = {
  left_side: tLater("Left side"),
  right_side: tLater("Right side"),
};

export const SIDE_LABELS: Record<TennisSide, string> = {
  us: tLater("Us"),
  them: tLater("Them"),
};

/** «Set 2». */
export function setText(number: number): string {
  return t("Set {number}", { number });
}

/** The points of a side in the game on: «30», «Advantage», or the count of
 * the tie-break. */
export function pointText(match: TennisUnderWay, side: TennisSide): string {
  const point = tennisPointOf(match, side);
  return point === "advantage" ? t("Advantage") : String(point);
}

/** «🎯 Ace Set 1 3'» for a tap with its time; without one, the tap alone. */
export function tennisTapText(
  match: TennisUnderWay,
  event: { kind: TennisKind; atMs: number | null },
): string {
  const tap = `${TENNIS_SIGNS[event.kind]} ${t(TENNIS_LABELS[event.kind])}`;
  const at = tennisMinuteOf(match, event.atMs);
  return at === null ? tap : `${tap} ${setText(at.set)} ${at.minute}'`;
}

/** «Luca / Marta 2–1 Circolo Lago · 6-4 3-6 7-6»: the line of a match of
 * the list with its sets; null with none of them. */
export function tennisRowLine(
  match: Pick<CourtMatchRow, "team" | "opponent" | "score_us" | "score_them" | "sets">,
): string | null {
  const line = matchLine(match);
  const sets =
    match.sets !== null && match.sets.length > 0 ? setsLine(match.sets) : null;
  const parts = [line, sets].filter((part): part is string => part !== null);
  return parts.length === 0 ? null : parts.join(" · ");
}
