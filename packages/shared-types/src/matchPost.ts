import type { MatchFormat, MatchPitch, MatchSport } from "./match.ts";

/**
 * GET /drawings/{id}/match (TASK-552 part G1, ADR-0436, part 0 choice 11):
 * what the post of a football or five-a-side match shows in the Feed
 * besides the run's time and metres, to whoever sees the drawing, from an
 * app that reads its run (a match indoors only for one that reads
 * `indoor`). 404 for a drawing not seen, or of a run without its match.
 * Never the position, the cards or the assists: the post does not show
 * them. fixtures/match-post.json.
 */
export interface MatchPost {
  activity: MatchSport;
  /** A match without a track (part B6): no pitch, its metres estimated. */
  indoor: boolean;
  format: MatchFormat | null;
  team: string | null;
  opponent: string | null;
  score_us: number;
  score_them: number;
  /** The minute of each of the player's goals, as the app counts it
   * (match/matchState.ts, minuteOf): the timed ones in their order, then
   * null for each added at the end. */
  goals: (number | null)[];
  /** Outdoors, with the pitch the match kept; else null. */
  pitch: MatchPitch | null;
  /** Its heat map on the pitch (part B5d); null without one. */
  heat: number[] | null;
}
