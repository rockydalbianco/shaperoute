import { useWindowDimensions } from "react-native";

import { paletteIn, tone } from "../../theme/tokens";
import { pillInk } from "../../ui/PillButton";

/**
 * The yellow of the new «Nutrition» (TASK-694): the black-and-yellow look's
 * own (TASK-666) whatever its switch says, as its buttons
 * (`ui/PillButton.tsx`). As a shape it keeps 3:1 on the page and on a card
 * in both tones; as words only where the tone lets it be read, and the
 * text's colour where it does not.
 */
export const DAY_YELLOW = paletteIn(tone, true).section.feed;
export const DAY_YELLOW_INK = pillInk("secondary");

/** Past this size of the phone's text, what stands side by side on the page
 * stands one under the other: beside each other it would be cut. */
export const DAY_LARGE_TEXT = 1.3;

export function useLargeText(): boolean {
  return useWindowDimensions().fontScale > DAY_LARGE_TEXT;
}
