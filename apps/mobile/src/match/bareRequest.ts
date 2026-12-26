import type { CourtMatchRequest, MatchRequest } from "@shaperoute/shared-types";

import type { AccountOutcome } from "../api/accounts";

/**
 * A match the API refused for its halves, periods or times (TASK-700):
 * before, the phone dropped it, score and all, without a word. Now it goes
 * once more without them, as a match with no periods and its taps without
 * a minute, which the season and the post read as they read one today. A
 * second «no», or one for anything else, drops it as before.
 */

/** The API's words for a match whose periods or times it will not take
 * (services/api/shaperoute_api/matches.py and court_matches.py; pydantic's
 * come inside a longer line). */
const TIMES_REFUSED = [
  "The halves are not inside the run.",
  "a half ends after it begins",
  "an event has both its half and its second",
  "the second half begins after the first ends",
  "an event is in a half the match had",
  "an event is inside its half",
  "a period ends after it begins",
  "an event has both its period and its second",
  "a period begins after the one before ends",
  "an event is in a period the match had",
  "an event is inside its period",
] as const;

/** Whether the API said no to the periods or the times of a match, and to
 * nothing else of it. */
export function timesRefused(outcome: AccountOutcome<unknown>): boolean {
  if (outcome.kind !== "api_error" || outcome.code !== "invalid_request") {
    return false;
  }
  const parts = outcome.message.split("; ");
  return (
    parts.length > 0 &&
    parts.every((part) => TIMES_REFUSED.some((words) => part.includes(words)))
  );
}

/** `request` without its halves and the minutes of its taps; the score,
 * the team, the opponent, the position, the taps, the pitch and its heat
 * map stay. */
export function bareMatch(request: MatchRequest): MatchRequest {
  return {
    ...request,
    halves: [],
    events: (request.events ?? []).map((event) => ({
      ...event,
      half: null,
      second: null,
    })),
  };
}

/** `request` without its periods and the times of its taps; the sets of
 * tennis and padel, the score and the rest stay. */
export function bareCourt(request: CourtMatchRequest): CourtMatchRequest {
  return {
    ...request,
    periods: [],
    events: (request.events ?? []).map((event) => ({
      ...event,
      period: null,
      second: null,
    })),
  };
}
