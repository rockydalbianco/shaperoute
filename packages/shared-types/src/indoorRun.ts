/**
 * A run, a walk or a ride indoors added from Apple Health (TASK-672 part S2,
 * ADR-0489, docs/API.md «Indoor run»): a workout on a treadmill or an indoor
 * bike that another app or a watch saved in Apple Health without a route,
 * kept as an imported run without a track. Mirrors
 * services/api/shaperoute_api/indoor_runs.py.
 */

/** The sports a run indoors is saved as. */
export const INDOOR_RUN_SPORTS = ["running", "walking", "cycling"] as const;
export type IndoorRunSport = (typeof INDOOR_RUN_SPORTS)[number];

/** What an app says in X-MuW-Reads to receive one, besides its sport and
 * `trackless`: the apps of before would show it as a run with an empty
 * line. */
export const INDOOR_RUN_READ = "indoor_run";

/** A workout longer than this is refused (422). */
export const INDOOR_RUN_MAX_S = 24 * 3600;
/** The most metres of one. */
export const INDOOR_RUN_MAX_M = 1_000_000;
/** Faster on average than this, in metres a second, the API answers 422:
 * the metres were not this workout's. */
export const INDOOR_RUN_MAX_SPEED_M_S: Readonly<Record<IndoorRunSport, number>> = {
  running: 8,
  walking: 5,
  cycling: 22,
};

/** PUT /me/indoor-runs/{key}: fixtures/indoor-run.json. Always saved as an
 * imported run (`source` "file"), ended before now. */
export interface IndoorRunRequest {
  activity: IndoorRunSport;
  started_at: string;
  ended_at: string;
  /** The whole metres Apple Health has for it (a fraction is a 422: round
   * it); 0, or left out, without any: the app then shows only the time. */
  distance_m?: number;
  /** The whole seconds it stood paused between its start and its end, as
   * Apple Health has them (its duration there is without them); 0 when
   * left out. Less than the time between the two. */
  paused_s?: number;
  /** The heart rate its watch wrote in Apple Health, both or neither,
   * HEART_BPM_MIN–HEART_BPM_MAX, the average not above the maximum. */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  /** «Show heart rate»: whether others see it; true when left out. */
  heart_shown?: boolean;
}

/** The run as saved: 201 the first time, then 200 with it unchanged, but
 * for `heart_shown`, which a second PUT can turn off (never on). */
export interface IndoorRun {
  id: string;
  activity: IndoorRunSport;
  started_at: string;
  /** Its seconds without its pauses, as of every run. */
  duration_s: number;
  /** 0 when Apple Health had no metres for it. */
  distance_m: number;
  /** The three only for one sent with its heart rate. */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  heart_shown?: boolean;
}
