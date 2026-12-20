import { useEffect } from "react";
import { AppState } from "react-native";

import { useDrawingsDoor } from "../social/drawingsDoor";
import { dropPending, loadPending, onSkiDayChange, PENDING_MS } from "./skiDayStore";

/** How often the days waiting for the API are tried again. */
export const RETRY_MS = 60_000;

/**
 * Sends the choices of the days of skiing saved (TASK-406 part D2): each
 * with PUT /me/activities/{key}/ski once the day itself is on the API. A day
 * still on its way answers 404, as does one without a connection: tried again
 * every RETRY_MS, and let go after PENDING_MS. Sent, or refused for good, it
 * leaves the phone. Nothing of activitiesDoor changes: the day goes as before.
 * The tries wait only while a day is queued and the app is in front
 * (TASK-557 part B): nobody else's phone wakes every minute, and back in
 * front a day still queued goes at once.
 */
export function useSkiDayOutbox(now: () => number = Date.now): void {
  const { keepSkiDay } = useDrawingsDoor();
  useEffect(() => {
    if (keepSkiDay === undefined) {
      return;
    }
    let gone = false;
    let sending = false;
    let again = false;
    // Its own drops are not news: only a day queued anew asks for a send.
    let dropping = false;
    const drop = (key: string) => {
      dropping = true;
      dropPending(key);
      dropping = false;
    };
    const send = async () => {
      if (sending) {
        again = true;
        return;
      }
      sending = true;
      try {
        do {
          again = false;
          for (const day of loadPending()) {
            if (gone) {
              return;
            }
            if (now() - day.at > PENDING_MS) {
              drop(day.key);
              continue;
            }
            const result = await keepSkiDay(day.key, day.request);
            if (!gone && result !== "later") {
              drop(day.key);
            }
          }
        } while (again && !gone);
      } finally {
        sending = false;
        sync();
      }
    };
    // The minute's try, armed only while a day waits and the app is in front.
    let awake = true;
    let timer: ReturnType<typeof setInterval> | null = null;
    const sync = (queued: number = loadPending().length) => {
      const wanted = !gone && awake && queued > 0;
      if (wanted && timer === null) {
        timer = setInterval(() => {
          const waiting = loadPending().length;
          if (waiting > 0) {
            void send();
          } else {
            sync(0);
          }
        }, RETRY_MS);
      } else if (!wanted && timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    void send();
    // The gear written letter by letter changes the file too: only a day
    // not seen before asks for a send.
    let seen = new Set(loadPending().map((day) => day.key));
    const stop = onSkiDayChange(() => {
      if (dropping) {
        return;
      }
      const keys = loadPending().map((day) => day.key);
      const queued = keys.some((key) => !seen.has(key));
      seen = new Set(keys);
      if (queued) {
        void send();
      } else if (!sending) {
        sync(keys.length);
      }
    });
    const subscription = AppState.addEventListener("change", (next) => {
      const was = awake;
      awake = next === "active";
      if (awake && !was) {
        void send();
      } else if (!awake && was) {
        sync(0);
      }
    });
    return () => {
      gone = true;
      stop();
      subscription.remove();
      sync(0);
    };
  }, [keepSkiDay, now]);
}
