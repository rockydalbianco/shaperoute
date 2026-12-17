import {
  type CourtMatchRequest,
  INDOOR_COURT_MATCH_SPORTS,
  INDOOR_MATCH_MAX_S,
  type IndoorCourtMatchRequest,
  type IndoorCourtMatchSport,
} from "@shaperoute/shared-types";

import {
  type BasketUnderWay,
  basketRequest,
  endBasket,
  resumeBasket,
} from "./basketState";
import { type IndoorHeartSent, plausibleMetres } from "./indoorMatch";
import {
  endTennis,
  resumeTennis,
  tennisRequest,
  type TennisUnderWay,
} from "./tennisState";

/**
 * A match of basketball, tennis or padel played indoors (TASK-552 part
 * D1b-A, ADR-0436), chosen with «Indoors» on the sheet before the match, as
 * football's (indoorMatch.ts): no track, its time on the phone's clock, its
 * quarters or sets and taps those of a match outdoors (basketState.ts,
 * tennisState.ts), its metres at the end from what Health counted from the
 * steps, or none (the user's choice «Sì, solo il tempo»).
 *
 * On the API it is two things, sent in this order: its run without a track
 * (PUT /me/indoor-court-matches/{key}), then its match
 * (PUT /me/court-matches/{key}), whose periods count from the run's start.
 */

export type CourtIndoorMatch = BasketUnderWay | TennisUnderWay;

export type CourtIndoor = {
  /** The run's key, made as a workout's: there is no first fix. */
  key: string;
  match: CourtIndoorMatch;
};

export function isIndoorCourtSport(value: unknown): value is IndoorCourtMatchSport {
  return (INDOOR_COURT_MATCH_SPORTS as readonly unknown[]).includes(value);
}

/** When its first quarter or set began; null with none begun. */
function firstWhistleMs(match: CourtIndoorMatch): number | null {
  if (match.sport === "basketball") {
    return match.quarters[0]?.fromMs ?? null;
  }
  for (const one of match.sets) {
    if (one.fromMs !== null) {
      return one.fromMs;
    }
  }
  return null;
}

/** «Stop»: the quarter or set on ends now. */
export function endCourtIndoor(
  match: CourtIndoorMatch,
  nowMs: number,
): CourtIndoorMatch {
  return match.sport === "basketball"
    ? endBasket(match, nowMs)
    : endTennis(match, nowMs);
}

/** «Keep going» from its end: what the end closed goes on. */
export function resumeCourtIndoor(match: CourtIndoorMatch): CourtIndoorMatch {
  return match.sport === "basketball" ? resumeBasket(match) : resumeTennis(match);
}

/** Its window on the clock: from its first whistle (or from the sheet, with
 * nothing played) to its end, at most INDOOR_MATCH_MAX_S; null before its
 * end, or with no time in it. */
export function courtIndoorWindow(
  indoor: CourtIndoor,
): { startMs: number; endMs: number } | null {
  const { match } = indoor;
  if (match.endedMs === null) {
    return null;
  }
  const startMs = Math.min(firstWhistleMs(match) ?? match.startedMs, match.endedMs);
  const endMs = Math.min(match.endedMs, startMs + INDOOR_MATCH_MAX_S * 1000);
  return endMs - startMs >= 1000 ? { startMs, endMs } : null;
}

/** The body of PUT /me/indoor-court-matches/{key}; null before its end. */
export function courtIndoorRunRequest(
  indoor: CourtIndoor,
  metres: number | null,
  heart: IndoorHeartSent | null = null,
): IndoorCourtMatchRequest | null {
  const window = courtIndoorWindow(indoor);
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

/** The body of PUT /me/court-matches/{key} for it: its periods and taps
 * inside its window; null before its end. */
export function courtIndoorMatchRequest(indoor: CourtIndoor): CourtMatchRequest | null {
  const window = courtIndoorWindow(indoor);
  if (window === null) {
    return null;
  }
  const { match } = indoor;
  return match.sport === "basketball"
    ? basketRequest(match, window.startMs, window.endMs)
    : tennisRequest(match, window.startMs, window.endMs);
}
