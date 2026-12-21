import type { ScrollView } from "react-native";

import { MEASURE_WAIT_MS, type Measurable, TourScroll } from "../tour/tourParts";

import { JUMP_MARGIN, jumpTo } from "./groupJump";

/** A view drawn at `y` on the screen, `height` tall. */
function at(y: number, height = 24): Measurable {
  return { measureInWindow: (callback) => callback(16, y, 300, height) };
}

/** The page of «Draw»: its top edge at `top` on the screen, scrolled by
 * `offset`. */
function page(top: number, offset: number) {
  const scrollTo = jest.fn();
  const scroll = new TourScroll();
  scroll.hold({
    scrollTo,
    getNativeScrollRef: () => at(top, 600),
  } as unknown as ScrollView);
  scroll.offset = offset;
  return { scroll, scrollTo };
}

describe("the jump of a shortcut to its group", () => {
  it("brings a title further down to the top of the page, with room above it", async () => {
    const { scroll, scrollTo } = page(100, 0);
    await expect(jumpTo(scroll, at(940), true)).resolves.toBe(true);
    expect(scrollTo).toHaveBeenCalledWith({ y: 840 - JUMP_MARGIN, animated: true });
  });

  it("counts how far the page is scrolled already, up as well as down", async () => {
    const { scroll, scrollTo } = page(100, 1200);
    // The title went past the top: 300 points above the page's edge.
    await jumpTo(scroll, at(-200), true);
    expect(scrollTo).toHaveBeenCalledWith({ y: 900 - JUMP_MARGIN, animated: true });
  });

  it("never asks for less than the top of the page", async () => {
    const { scroll, scrollTo } = page(100, 0);
    await jumpTo(scroll, at(104), true);
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
  });

  it("goes there at once with «Reduce Motion» on", async () => {
    const { scroll, scrollTo } = page(100, 0);
    await jumpTo(scroll, at(940), false);
    expect(scrollTo).toHaveBeenCalledWith({ y: 840 - JUMP_MARGIN, animated: false });
  });

  it("does nothing outside a page that scrolls, or before the title is drawn", async () => {
    await expect(jumpTo(null, at(940), true)).resolves.toBe(false);
    await expect(jumpTo(new TourScroll(), at(940), true)).resolves.toBe(false);
    const { scroll, scrollTo } = page(100, 0);
    await expect(jumpTo(scroll, null, true)).resolves.toBe(false);
    // A title with no size is not on the page.
    await expect(jumpTo(scroll, at(940, 0), true)).resolves.toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("gives up on a title that does not answer", async () => {
    jest.useFakeTimers();
    try {
      const { scroll, scrollTo } = page(100, 0);
      const silent: Measurable = { measureInWindow: () => {} };
      const jump = jumpTo(scroll, silent, true);
      await jest.advanceTimersByTimeAsync(MEASURE_WAIT_MS);
      await expect(jump).resolves.toBe(false);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});
