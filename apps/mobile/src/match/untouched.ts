import type { GolfUnderWay } from "../golf/golfState";
import type { BasketUnderWay } from "./basketState";
import type { MatchUnderWay } from "./matchState";
import type { TennisUnderWay } from "./tennisState";

/**
 * A match never touched (TASK-700, Luca's choice of 2026-12-25: «no no» to
 * saving it as 0–0): the sheet never closed with «Done», no period on the
 * clock, no tap, and 0–0. It is not sent with the run, which is saved as
 * always: an end card left as it was is no draw in the season. A real 0–0,
 * with the clock or a tap used or the sheet closed, is a match.
 */
export function untouchedMatch(match: MatchUnderWay): boolean {
  return (
    !match.set &&
    match.halves.length === 0 &&
    match.events.length === 0 &&
    match.scoreUs === 0 &&
    match.scoreThem === 0
  );
}

export function untouchedBasket(match: BasketUnderWay): boolean {
  return (
    !match.set &&
    match.quarters.length === 0 &&
    match.events.length === 0 &&
    match.scoreUs === 0 &&
    match.scoreThem === 0
  );
}

export function untouchedTennis(match: TennisUnderWay): boolean {
  return (
    !match.set &&
    match.events.length === 0 &&
    match.steps.length === 0 &&
    (match.points === undefined ||
      (match.points.us === 0 && match.points.them === 0)) &&
    match.sets.every((one) => one.fromMs === null && one.us === 0 && one.them === 0)
  );
}

/** A round of golf with nothing marked: no stroke, no putt, no fairway. The
 * holes gone by without a tap, and the pars, are not a round. */
export function untouchedGolf(round: GolfUnderWay): boolean {
  return round.holes.every(
    (hole) => hole.strokes === 0 && hole.putts === 0 && hole.fairwayHit === null,
  );
}
