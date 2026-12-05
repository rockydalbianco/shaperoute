import type { RunActivity } from "./index.ts";

/**
 * GET /me/sport-outings?activity=&from=YYYY-MM-DD&to=YYYY-MM-DD (TASK-526 part A,
 * ADR-0421): the asker's own outings of one sport without «Draw» (cross-
 * country skiing, ski touring, mountaineering) that began between the two
 * days, both counted, by UTC; the latest first. Only numbers the API already
 * keeps: the climb it counted (runs.climb_m) and the highest point of the
 * elevation profile the phone sent (run_stats). Example:
 * packages/shared-types/fixtures/sport-outings.json.
 */
export interface SportOuting {
  /** The run's key, as the calendar's `id`. */
  id: string;
  started_at: string;
  distance_m: number;
  /** Pauses left out. */
  duration_s: number;
  /** Null for a run saved without heights, or before TASK-324. */
  climb_m: number | null;
  /** The highest point of its profile; null without one. */
  top_m: number | null;
  /**
   * On the water (TASK-533 part C1, ADR-0428): the top speed held ten
   * seconds (three on a surfboard), in metres a second; null for any other
   * sport, or for an outing saved without one. Absent from a server before
   * part C1.
   */
  top_speed_mps?: number | null;
  /** A surf session's waves; null for any other sport, or without them. */
  waves?: number | null;
  /** A surf session's longest wave, in metres; null without one. */
  longest_wave_m?: number | null;
  title: string | null;
  place: string | null;
}

export interface SportOutings {
  activity: RunActivity;
  from: string;
  to: string;
  outings: SportOuting[];
}

/** The sports GET /me/sport-outings answers for. */
export const OUTING_ACTIVITIES = ["xc_skiing", "ski_touring", "alpinism"] as const;

export type OutingActivity = (typeof OUTING_ACTIVITIES)[number];

/** A season is at most this many days, as the ski season's. */
export const OUTINGS_MAX_DAYS = 400;
