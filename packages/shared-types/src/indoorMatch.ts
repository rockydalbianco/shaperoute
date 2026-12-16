/**
 * A match indoors (TASK-552 part B6a, ADR-0436, docs/API.md «Indoor match»):
 * a run of football or five-a-side played where the GPS does not reach,
 * saved without a track, its metres estimated from the steps the phone or
 * the watch wrote in Health. Its match, the score and the taps, is kept by
 * PUT /me/matches/{key} as for a run with its track, without a pitch.
 * Mirrors services/api/shaperoute_api/indoor_matches.py.
 */

/** The sports of a match indoors on /me/indoor-matches; basketball, tennis
 * and padel have endpoints of their own, INDOOR_COURT_MATCH_SPORTS below. */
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

/**
 * A match indoors of basketball, tennis or padel (TASK-552 part D1b): the
 * same run, on endpoints of its own, PUT and GET
 * /me/indoor-court-matches/{key}, so that football and five-a-side answer
 * as before; its match is then kept by PUT /me/court-matches/{key}
 * (match.ts), its periods within the run's seconds.
 */
export const INDOOR_COURT_MATCH_SPORTS = ["basketball", "tennis", "padel"] as const;
export type IndoorCourtMatchSport = (typeof INDOOR_COURT_MATCH_SPORTS)[number];
/** What an app says in X-MuW-Reads, besides its sport, `trackless` and
 * `indoor`, to receive one (fixtures/reads.json): the apps of before know
 * a match indoors of football and five-a-side alone, and never do. */
export const INDOOR_COURT_READ = "indoor_court";

/** PUT /me/indoor-court-matches/{key}:
 * fixtures/indoor-court-match-request.json. */
export interface IndoorCourtMatchRequest extends Omit<IndoorMatchRequest, "activity"> {
  activity: IndoorCourtMatchSport;
}

/** The match as saved, as IndoorMatch. */
export interface IndoorCourtMatch extends Omit<IndoorMatch, "activity"> {
  activity: IndoorCourtMatchSport;
}
