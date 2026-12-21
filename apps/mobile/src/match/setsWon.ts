import type { CourtSet } from "@shaperoute/shared-types";

/**
 * The sets won and lost of a match of tennis or padel (TASK-552, the user's
 * «Sì, correggi il conteggio dei set» of 2026-12-21): only a finished set
 * counts. A set is finished at 6 games with two ahead (also a long one,
 * 8-6 or 70-68, without a tie-break) or at 7-5 and 7-6 (the tie-break). A
 * match stopped at 6-4 2-1 is 1–0, its second set shown as it is; the
 * result (won, lost, tied) comes from the finished sets alone. The API
 * takes this count, and the one of before from an app of before.
 */

/** A set closes at this many games with two ahead… */
const SET_GAMES = 6;
/** …or at 7-6, after the tie-break. */
const TIE_BREAK_GAMES = 7;

export function isSetFinished(set: CourtSet): boolean {
  const most = Math.max(set.us, set.them);
  const least = Math.min(set.us, set.them);
  return (
    (most >= SET_GAMES && most - least >= 2) ||
    (most === TIE_BREAK_GAMES && least === TIE_BREAK_GAMES - 1)
  );
}

/** The finished sets each side won. */
export function setsWon(sets: readonly CourtSet[]): { us: number; them: number } {
  const finished = sets.filter(isSetFinished);
  return {
    us: finished.filter((one) => one.us > one.them).length,
    them: finished.filter((one) => one.us < one.them).length,
  };
}
