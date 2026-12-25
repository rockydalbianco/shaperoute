/**
 * A stretching session (TASK-475, ADR-0386, docs/API.md «Stretching»): a run
 * of the activity `stretching` saved without a track, the routine it
 * followed in place of a line. A yoga session (TASK-531 part B, ADR-0426)
 * is the same, saved as `yoga`, and a pilates session (TASK-676 part B,
 * ADR-0492), saved as `pilates`. Mirrors
 * services/api/shaperoute_api/stretch_sessions.py.
 */

/** What a session is saved as (stretch_sessions.py `SessionActivity`). */
export const STRETCH_SESSION_ACTIVITIES = ["stretching", "yoga", "pilates"] as const;
export type StretchSessionActivity = (typeof STRETCH_SESSION_ACTIVITIES)[number];

/** The minutes a routine may be chosen in: 3, 5 or 10 today. */
export const STRETCH_MINUTES_MAX = 60;
/** The exercises of a session, «Skip» left out. */
export const STRETCH_EXERCISES_MAX = 100;
/** A session longer than this is refused (422). */
export const STRETCH_SESSION_MAX_S = 4 * 3600;
/** The routine's key on the phone: `morning`, `afterRun`, `afterGym`. */
export const STRETCH_ROUTINE_PATTERN = /^[A-Za-z0-9_]{1,40}$/;

/** A pause («Pause»), in seconds since the session began: out of its time. */
export interface StretchPause {
  from_s: number;
  to_s: number;
}

/** PUT /me/stretch-sessions/{key}: fixtures/stretch-session.json. */
export interface StretchSessionRequest {
  started_at: string;
  ended_at: string;
  pauses?: StretchPause[];
  routine: string;
  minutes: number;
  exercises: number;
  /** `stretching` when missing, as every app before TASK-531 sends it. An
   * API without migration 0096 refuses the field (422): only a yoga session
   * says it, and a pilates one, which needs migration 0137. */
  activity?: StretchSessionActivity;
  /** "file" for a session another app or a watch saved in Apple Health
   * (TASK-672, ADR-0489, fixtures/stretch-session-health.json): `routine`
   * is then STRETCH_HEALTH_ROUTINE, `minutes` its length to the minute (60
   * at most), `exercises` 0, no pauses, ended before now. Absent for one
   * MuW guided. Only to an API with TASK-672 part S: an older one answers
   * 422. */
  source?: StretchSessionSource;
  /** The heart rate its watch wrote in Apple Health, both or neither, the
   * average not above the maximum; only with `source` "file". */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  /** «Show heart rate»: whether others see it; true when left out. */
  heart_shown?: boolean;
}

/** Where a session comes from (TASK-672): guided by MuW, or one of another
 * app added from Apple Health. */
export const STRETCH_SESSION_SOURCES = ["muw", "file"] as const;
export type StretchSessionSource = (typeof STRETCH_SESSION_SOURCES)[number];
/** What stands for the routine of a session of another app, which has
 * none. */
export const STRETCH_HEALTH_ROUTINE = "appleHealth";

/** The session as saved: 201 the first time, then 200 with it unchanged.
 * `duration_s` is the API's, from start to end without the pauses. */
export interface StretchSession {
  id: string;
  started_at: string;
  duration_s: number;
  routine: string;
  minutes: number;
  exercises: number;
  /** What it was saved as; missing from an API of before TASK-531 part B1,
   * where every session is of `stretching`. */
  activity?: StretchSessionActivity;
  /** The three only for a session sent with its heart rate (TASK-672). */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  heart_shown?: boolean;
}

/** GET /drawings/{id}/stretch: what the post of a session shows besides the
 * run's time; 404 for an app that does not read it (X-MuW-Reads). */
export interface StretchFigures {
  routine: string;
  minutes: number;
  exercises: number;
  /** Its heart rate when its owner shows it, and always to its owner
   * (TASK-672). */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
}
