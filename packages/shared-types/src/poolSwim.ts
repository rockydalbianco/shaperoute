/**
 * A swim in a pool (TASK-400, ADR-0334, docs/API.md «Pool swim»): a run of
 * the activity `swimming` saved without a track, the pool and the lengths in
 * place of a line. Mirrors services/api/shaperoute_api/pool_swims.py.
 */

/** The pool chosen before the swim: 25 m, 50 m or one written («Other»),
 * in metres, kept to the centimetre (33.33 m). */
export const POOL_LENGTH_MIN_M = 10;
export const POOL_LENGTH_MAX_M = 100;
/** The lengths written at the end («How many lengths?»). */
export const POOL_LENGTHS_MAX = 1000;
/** Faster than this the API answers 422: the lengths or the pool were
 * written wrong. */
export const POOL_MAX_SPEED_M_S = 2.5;
/** The beats a minute the API takes for a swim's heart rate (TASK-409 part
 * B): outside, 422. */
export const HEART_BPM_MIN = 30;
export const HEART_BPM_MAX = 230;

/** A pause («Pause»), in seconds since the swim began: out of its time. */
export interface PoolPause {
  from_s: number;
  to_s: number;
}

/** PUT /me/pool-swims/{key}: fixtures/pool-swim.json. */
export interface PoolSwimRequest {
  started_at: string;
  ended_at: string;
  pauses?: PoolPause[];
  pool_length_m: number;
  lengths: number;
  /** The heart rate its watch wrote in Apple Health during the swim
   * (TASK-409 part B), both or neither; the average not above the maximum. */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  /** «Show heart rate»: whether others see it; true when left out. */
  heart_shown?: boolean;
  /** "file" for a swim another app or a watch saved in Apple Health
   * (TASK-672, ADR-0489, fixtures/pool-swim-health.json): no pauses, ended
   * before now; the pool is Health's or the one written in the import
   * form, the lengths its metres over the pool. Absent for one recorded
   * with MuW. Only to an API with TASK-672 part S: an older one answers
   * 422. */
  source?: PoolSwimSource;
}

/** Where a swim in a pool comes from (TASK-672): recorded with MuW, or one
 * of another app added from Apple Health. */
export const POOL_SWIM_SOURCES = ["muw", "file"] as const;
export type PoolSwimSource = (typeof POOL_SWIM_SOURCES)[number];

/** The swim as saved: 201 the first time, then 200 with it unchanged.
 * `duration_s` is the API's, from start to end without the pauses;
 * `distance_m` the lengths times the pool, to the metre. */
export interface PoolSwim {
  id: string;
  started_at: string;
  duration_s: number;
  distance_m: number;
  pool_length_m: number;
  lengths: number;
  /** The three only for a swim sent with its heart rate. */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  heart_shown?: boolean;
}

/** GET /drawings/{id}/pool-swim: what the post of a swim in a pool shows
 * besides the run's time and metres; 404 for an app that does not read it
 * (X-MuW-Reads). */
export interface PoolSwimFigures {
  pool_length_m: number;
  lengths: number;
  /** Its heart rate when its owner shows it, and always to its owner. */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
}
