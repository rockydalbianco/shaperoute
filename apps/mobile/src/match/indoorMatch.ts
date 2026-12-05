import {
  INDOOR_MATCH_MAX_DISTANCE_M,
  INDOOR_MATCH_MAX_S,
  INDOOR_MATCH_MAX_SPEED_M_S,
  type IndoorMatchRequest,
  type IndoorMatchSport,
  type MatchRequest,
} from "@shaperoute/shared-types";

import { matchRequest, type MatchUnderWay } from "./matchState";

/**
 * A match played indoors (TASK-552 part B6b, ADR-0436): football or
 * five-a-side where the GPS does not reach, chosen with «Indoors» on the
 * sheet before the whistle (the user's choice «SI INTERRUTTORE»). It has no
 * track: its time runs on the phone's clock, its taps are those of any
 * match (matchState.ts), and its metres come at the end from what Health
 * counted from the steps, or none (the user's choice «Sì, solo il tempo»).
 *
 * On the API it is two things, sent in this order: its run without a track
 * (PUT /me/indoor-matches/{key}), then its match (PUT /me/matches/{key}),
 * whose halves count from the run's start.
 */

export type IndoorMatch = {
  /** The run's key, made as a workout's: there is no first fix. */
  key: string;
  match: MatchUnderWay & { sport: IndoorMatchSport };
};

/** The heart rate sent with it: its average and maximum, and «Show heart
 * rate», as a swim's. */
export type IndoorHeartSent = { avgBpm: number; maxBpm: number; shown: boolean };

/** Its window on the clock: from its first whistle (or from the sheet, with
 * no half played) to its end, at most INDOOR_MATCH_MAX_S; null before its
 * end, or with no time in it. */
export function indoorWindow(
  indoor: IndoorMatch,
): { startMs: number; endMs: number } | null {
  const { match } = indoor;
  if (match.endedMs === null) {
    return null;
  }
  const startMs = match.halves[0]?.fromMs ?? match.startedMs;
  const endMs = Math.min(match.endedMs, startMs + INDOOR_MATCH_MAX_S * 1000);
  return endMs - startMs >= 1000 ? { startMs, endMs } : null;
}

/** The metres Health counted, as the API takes them: whole, and 0 when
 * there are none or no player runs them in that time (the estimate is
 * dropped, the match kept). */
export function plausibleMetres(metres: number | null, seconds: number): number {
  if (metres === null || !Number.isFinite(metres) || metres <= 0) {
    return 0;
  }
  const whole = Math.round(metres);
  if (
    whole > INDOOR_MATCH_MAX_DISTANCE_M ||
    whole > INDOOR_MATCH_MAX_SPEED_M_S * seconds
  ) {
    return 0;
  }
  return whole;
}

/** The body of PUT /me/indoor-matches/{key}; null before its end. */
export function indoorMatchRequest(
  indoor: IndoorMatch,
  metres: number | null,
  heart: IndoorHeartSent | null = null,
): IndoorMatchRequest | null {
  const window = indoorWindow(indoor);
  if (window === null) {
    return null;
  }
  const seconds = (window.endMs - window.startMs) / 1000;
  return {
    activity: indoor.match.sport,
    started_at: new Date(window.startMs).toISOString(),
    ended_at: new Date(window.endMs).toISOString(),
    distance_m: plausibleMetres(metres, seconds),
    ...(heart === null
      ? {}
      : {
          heart_avg_bpm: heart.avgBpm,
          heart_max_bpm: heart.maxBpm,
          heart_shown: heart.shown,
        }),
  };
}

/** The body of PUT /me/matches/{key} for it: its halves and taps inside
 * its window; null before its end. */
export function indoorMatchOf(indoor: IndoorMatch): MatchRequest | null {
  const window = indoorWindow(indoor);
  if (window === null) {
    return null;
  }
  return matchRequest(indoor.match, window.startMs, window.endMs);
}
