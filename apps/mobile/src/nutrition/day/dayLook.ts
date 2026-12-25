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
 * stands one under the other. */
export const DAY_LARGE_TEXT = 1.3;

/** How small a name or a number on one line may get before it is cut. */
export const DAY_SHRINK = 0.7;

/**
 * Whether two things have room beside each other on the page: `fixed`
 * points of its width do not grow with the phone's text, and the longest
 * words take `words` points at the text's own size. With no room (a narrow
 * phone, a large text) one stands under the other: on a line too short a
 * word would be broken in two.
 */
export function useRoomBeside(fixed: number, words: number): boolean {
  const { width, fontScale } = useWindowDimensions();
  return fontScale <= DAY_LARGE_TEXT && width >= fixed + words * fontScale;
}
