import type { ToneChoice } from "./tone";
import { paletteIn, tone } from "./tokens";

/**
 * The colour of where a match was played (TASK-552, ADR-0436): the zones of
 * a court and of a pitch, and the pitch drawn on the map of its corners. It
 * is a colour of the data, not of a section, so the black-and-yellow look
 * leaves it alone (TASK-666 part G1, ADR-0485): the orange of `choice`'s
 * tone as it is with the look off. With the look on `hue.orange` is the
 * yellow, and a pitch in the route's yellow would read as a route.
 *
 * Off, this is `hue.orange` value by value (`matchHeat.test.ts`).
 */
export function matchHeatOf(choice: ToneChoice): string {
  return paletteIn(choice, false).hue.orange;
}

/** The match's heat in the tone the app is shown in. */
export const matchHeat: string = matchHeatOf(tone);
