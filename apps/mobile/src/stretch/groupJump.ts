import { space } from "../theme/tokens";
import { measure, type Measurable, type TourScroll } from "../tour/tourParts";

/**
 * The jump of a shortcut of the stretching home (TASK-520, ADR-0415): the
 * home has no scroll of its own, it sits in the page of «Draw», so a
 * shortcut asks that page's scroll — the one the tour of the first opening
 * already keeps (`TourScrollContext`) — to bring a group's title to its
 * top. Nothing of the page changes for it.
 */

/** Room left between the top of the page and the title brought there. */
export const JUMP_MARGIN = space.lg;

/**
 * Scrolls `scroll` so that `title` is at its top; `animated` false for
 * «Reduce Motion». False when there is nothing to scroll or the title is
 * not on the page: outside «Draw», or before the first layout.
 */
export async function jumpTo(
  scroll: TourScroll | null,
  title: Measurable | null,
  animated: boolean,
): Promise<boolean> {
  const view = scroll?.view;
  const host = view?.getNativeScrollRef?.();
  if (!scroll || !view || !host || title === null) {
    return false;
  }
  const [box, frame] = await Promise.all([measure(title), measure(host)]);
  if (box === null || frame === null) {
    return false;
  }
  // Where the title is in the content: how far the page is scrolled now,
  // plus how far under the page's top edge the title is drawn.
  const y = Math.max(0, scroll.offset + box.y - frame.y - JUMP_MARGIN);
  view.scrollTo({ y, animated });
  return true;
}
