import type { CourtFormat, CourtSet, CourtSport, MatchPitch } from "./match.ts";

/**
 * GET /drawings/{id}/court-match (TASK-552 part L, ADR-0436): what the post
 * of a basketball, tennis or padel match shows in the Feed besides the
 * run's time and metres, to whoever sees the drawing, from an app that
 * reads its run (a match indoors only for one that reads `indoor_court`).
 * 404 for a drawing not seen, one that is not there, or of a run without
 * its match, or whose match is not a court's (one of football, kept when
 * the post's sport was changed). To an app that says READS_COURT_HEAT
 * (part J1), also the court, when the match keeps one, and its heat map
 * when it keeps that too. Its own endpoint, apart from football's /match:
 * an app of before never asks it. Never the position, the taps one by one
 * or the periods: the post does not show them.
 * fixtures/court-match-post.json.
 */
export interface CourtMatchPost {
  activity: CourtSport;
  /** A match without a track (part D1b): its metres estimated. */
  indoor: boolean;
  /** Tennis only: «singles» or «doubles». */
  format: CourtFormat | null;
  team: string | null;
  opponent: string | null;
  /** Basketball: the points; tennis and padel: the sets won and lost. */
  score_us: number;
  score_them: number;
  /** Tennis and padel: the games of each set; null for basketball. */
  sets: CourtSet[] | null;
  /** Basketball: the player's own points, from the taps; null otherwise. */
  points: number | null;
  /** Part J1: only to an app that says READS_COURT_HEAT, and only when the
   * match keeps a court (basketball or tennis); left out otherwise. */
  court?: MatchPitch;
  /** Only with `court`, when the match keeps it: the seconds in each of
   * COURT_HEAT_ZONES. */
  heat?: number[];
}
