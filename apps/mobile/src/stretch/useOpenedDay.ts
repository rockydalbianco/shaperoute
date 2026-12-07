import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { isoDate } from "../gym/program";

/**
 * The moment a «Today» page was opened (TASK-571 part B): what it proposes
 * does not change under the finger at the turn of an hour, but a page left
 * open overnight, under the other tabs, does not go on showing yesterday.
 * It moves to the time now only when the app comes back to the front on
 * another day of the phone's calendar. `now`, for the tests, holds it still.
 */
export function useOpenedDay(now?: Date): Date {
  const [opened, setOpened] = useState(() => now ?? new Date());
  const fixed = now !== undefined;
  useEffect(() => {
    if (fixed) {
      return;
    }
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        return;
      }
      const fresh = new Date();
      setOpened((was) => (isoDate(was) === isoDate(fresh) ? was : fresh));
    });
    return () => listener.remove();
  }, [fixed]);
  return opened;
}
