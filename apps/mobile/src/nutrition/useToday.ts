import { useEffect, useState } from "react";

import { useOnScreen } from "../ui/useOnScreen";
import { watchDay } from "./dayClock";
import { type LocalDay, localDayOf } from "./localDay";

/**
 * The day the phone's calendar shows (TASK-678). A page left open went on
 * calling yesterday «Today», and the breakfast written in the morning went
 * there. The day is looked at when the page comes on screen and, while it is
 * there, at midnight; out of sight no clock runs. `given`, for the tests,
 * holds it still.
 */
export function useToday(given?: LocalDay): LocalDay {
  const seen = useOnScreen();
  const [today, setToday] = useState<LocalDay>(() => localDayOf(new Date()));
  const watching = seen && given === undefined;
  useEffect(() => {
    if (!watching) {
      return;
    }
    return watchDay(setToday);
  }, [watching]);
  return given ?? today;
}

/**
 * The day a page is on, and how to change it: it starts on `today` and, when
 * that moves, goes with it. Who was looking at another day stays there, and
 * while `held` (a sheet open, a meal being written) nothing moves under the
 * finger: the page goes on once it is let go.
 */
export function useShownDay(
  today: LocalDay,
  held = false,
): [LocalDay, (day: LocalDay) => void] {
  const [day, setDay] = useState<LocalDay>(today);
  // The «today» the page went to last.
  const [followed, setFollowed] = useState<LocalDay>(today);
  if (today !== followed && !held) {
    setFollowed(today);
    if (day === followed) {
      setDay(today);
    }
  }
  return [day, setDay];
}
