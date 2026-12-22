import type { MatchSport } from "@shaperoute/shared-types";

import { isBasketMatch, isTennisMatch } from "../courtSport";
import { isMatchSport } from "../matchSport";
import type { TennisSport } from "../tennisState";
import { courtPlayOn } from "./courtPlayOn";

/**
 * Whether a match of `sport` is played on its own screen (TASK-552 part N)
 * and not on the run's card. Its recording then never pauses by itself, as
 * players stand still between two points, and says no kilometres
 * (useFreeRun). Tennis, padel, football, five-a-side and basketball.
 */
export type PlaySport = TennisSport | MatchSport | "basketball";

export function playsOnItsScreen(sport: string): sport is PlaySport {
  return (
    (isTennisMatch(sport) || isMatchSport(sport) || isBasketMatch(sport)) &&
    courtPlayOn()
  );
}
