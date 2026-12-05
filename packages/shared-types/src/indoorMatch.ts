/**
 * A match indoors (TASK-552 part B6a, ADR-0436, docs/API.md «Indoor match»):
 * a run of football or five-a-side played where the GPS does not reach,
 * saved without a track, its metres estimated from the steps the phone or
 * the watch wrote in Health. Its match, the score and the taps, is kept by
 * PUT /me/matches/{key} as for a run with its track, without a pitch.
 * Mirrors services/api/shaperoute_api/indoor_matches.py.
 */

/** The sports a match indoors is of, for now; basketball, tennis and padel
 * come with their own parts (D, H). */
export const INDOOR_MATCH_SPORTS = ["football", "futsal"] as const;
export type IndoorMatchSport = (typeof INDOOR_MATCH_SPORTS)[number];
/** The longest match the API takes, from the whistle to the end. */
export const INDOOR_MATCH_MAX_S = 6 * 60 * 60;
/** The most metres it takes for a match. */
export const INDOOR_MATCH_MAX_DISTANCE_M = 50_000;
/** Faster than this on average, half-time and all, the API answers 422:
 * the steps were not the player's. */
export const INDOOR_MATCH_MAX_SPEED_M_S = 4;
/** What an app says in X-MuW-Reads to receive a match indoors, with its
 * sport and `trackless` (fixtures/reads.json). */
export const INDOOR_READ = "indoor";

/** PUT /me/indoor-matches/{key}: fixtures/indoor-match.json. */
export interface IndoorMatchRequest {
  activity: IndoorMatchSport;
  /** The whistle: the halves of its match count from here. */
  started_at: string;
  ended_at: string;
  /** The metres Health wrote for the match, estimated from the steps; 0 or
   * left out without an estimate, and the app shows only the time. */
  distance_m?: number;
  /** The heart rate from the watch, both or neither (HEART_BPM_MIN and
   * HEART_BPM_MAX, poolSwim.ts); the average not above the maximum. */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  /** «Show heart rate»: whether others see it; true when left out. */
  heart_shown?: boolean;
}

/** The match as saved: 201 the first time, then 200 with it unchanged.
 * `duration_s` is the API's, from the whistle to the end, half-time inside. */
export interface IndoorMatch {
  id: string;
  activity: IndoorMatchSport;
  started_at: string;
  duration_s: number;
  distance_m: number;
  /** The three only for a match sent with its heart rate. */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  heart_shown?: boolean;
}
