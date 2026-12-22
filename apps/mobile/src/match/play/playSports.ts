import { isTennisMatch } from "../courtSport";
import type { TennisSport } from "../tennisState";
import { courtPlayOn } from "./courtPlayOn";

/**
 * Whether a match of `sport` is played on its own screen (TASK-552 part N)
 * and not on the run's card. Its recording then never pauses by itself, as
 * players stand still between two points, and says no kilometres
 * (useFreeRun). Tennis and padel for now; football, five-a-side and
 * basketball join here with their screens.
 */
export function playsOnItsScreen(sport: string): sport is TennisSport {
  return isTennisMatch(sport) && courtPlayOn();
}
