import { distanceReader } from "./distanceModules";
import type { DistanceReader } from "./distanceReader";

/**
 * Whether the end of a match indoors reads the metres walked and run from
 * Apple Health (TASK-552 part B6b). Off until the 1.3.0 build: the 1.2.2
 * binary's Health text (NSHealthShareUsageDescription in app.json) does not
 * name the distance, and reading it would open Health's sheet for a type
 * that text does not explain. The heart rate, already named and asked
 * today, stays. It goes on in the 1.3.0 cut with the new Health text: an
 * update made from `main` after that cut no longer reaches the 1.2.2
 * runtime.
 */
export const MATCH_DISTANCE_ON: boolean = false;

/** The reader of the metres for the end of a match indoors: the phone's,
 * or none while off (nothing asked, nothing read: the match keeps its
 * time and its heart rate). */
export function matchDistanceReader(
  on: boolean = MATCH_DISTANCE_ON,
): DistanceReader | null {
  return on ? distanceReader() : null;
}
