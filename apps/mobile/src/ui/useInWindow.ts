import { type RefObject, useEffect, useState } from "react";
import { useWindowDimensions, type View } from "react-native";

import { useOnScreen } from "./useOnScreen";

/** How often a view asks where it is, in milliseconds. */
export const IN_WINDOW_MS = 500;

/**
 * Whether any of the view `ref` is within the window, up or down, on a page
 * that can be seen (TASK-620 part D): asked of the phone twice a second
 * while its page is on the screen (`useOnScreen`), so a list need not tell
 * its rows. False until the first answer. For a few views costly to keep
 * moving, not for every row of a list.
 */
export function useInWindow(ref: RefObject<View | null>): boolean {
  const { height: windowHeight } = useWindowDimensions();
  const pageSeen = useOnScreen();
  const [within, setWithin] = useState(false);
  useEffect(() => {
    if (!pageSeen) {
      return;
    }
    let live = true;
    const ask = () =>
      ref.current?.measureInWindow((_x, y, _width, height) => {
        if (live) {
          setWithin(height > 0 && y + height > 0 && y < windowHeight);
        }
      });
    ask();
    const timer = setInterval(ask, IN_WINDOW_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [ref, windowHeight, pageSeen]);
  return pageSeen && within;
}
