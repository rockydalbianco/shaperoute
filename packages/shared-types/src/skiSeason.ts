/**
 * The season of a skier (TASK-429 part C1, ADR-0357, docs/API.md «Ski
 * resorts»). Mirrors services/api/shaperoute_api/ski_season.py; the days one
 * by one (TASK-549 part A, ADR-0433) ski_season_days.py.
 */

import type { DrawingPhoto, Visibility } from "./index.ts";
import type { SnowType } from "./skiDays.ts";

/** A resort of the season, for the map «where you skied» (TASK-549 part
 * A): its centre, its days and the metres skied down there. */
export interface SkiSeasonResort {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** At least 1. */
  days: number;
  /** From the days with parts. */
  vertical_m: number;
}

/** GET /me/ski-season?from=YYYY-MM-DD&to=YYYY-MM-DD: the asker's own days
 * of skiing that began between the two days, both counted, and the sums of
 * their lifts and descents: fixtures/ski-season.json. A day saved before
 * its parts were sent counts in `days` only. At most SKI_SEASON_MAX_DAYS. */
export interface SkiSeason {
  from: string;
  to: string;
  days: number;
  /** The days whose parts the sums below count. */
  days_with_parts: number;
  /** The metres of the descents. */
  skied_m: number;
  /** The metres skied down. */
  vertical_m: number;
  descents: number;
  lifts: number;
  /** The fastest descent's top speed; null without one. */
  top_mps: number | null;
  /** The time on the move, lifts and descents. */
  moving_s: number;
  /** Where the days were: the most days first, then the most metres down.
   * A day without a resort is in the sums, on none. Missing from an API
   * before TASK-549. */
  resorts?: SkiSeasonResort[];
}

export const SKI_SEASON_MAX_DAYS = 400;

/** The most days GET /me/ski-days gives: the latest. */
export const SKI_SEASON_DAYS_MAX = 400;
/** The photos of a day in the list; the rest are on its post. */
export const SKI_DAY_PHOTOS_SHOWN = 3;

/** The post of a day of skiing, as the list shows it. */
export interface SkiDayPost {
  id: string;
  /** "only_me": the day is not published. */
  visibility: Visibility;
  /** The first SKI_DAY_PHOTOS_SHOWN, in the post's order. The server keeps
   * photos only while others see the post: none for "only_me". */
  photos: DrawingPhoto[];
  photo_count: number;
}

/** A day of skiing of the season, published or not. */
export interface SkiSeasonDay {
  /** The key the phone gave the run, as in /me/activities. */
  key: string;
  started_at: string;
  distance_m: number;
  duration_s: number;
  place: string | null;
  resort: { id: string; name: string } | null;
  snow: SnowType | null;
  /** The phone sent its lifts and descents: the numbers below are theirs;
   * false, they are 0 and null. */
  has_parts: boolean;
  vertical_m: number;
  skied_m: number;
  descents: number;
  lifts: number;
  top_mps: number | null;
  moving_s: number;
  /** Null for a day without a post. */
  post: SkiDayPost | null;
}

/** GET /me/ski-days?from=YYYY-MM-DD&to=YYYY-MM-DD: the asker's own days of
 * skiing that began between the two days, the latest first:
 * fixtures/ski-season-days.json. */
export interface SkiSeasonDays {
  from: string;
  to: string;
  days: SkiSeasonDay[];
}
