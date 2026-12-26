import { LIVE_MAP_VIEW_EVERY_S, type LiveMapDot } from "@shaperoute/shared-types";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import { sessionEnded } from "../account/messages";
import { fetchLiveMap, type LiveMapApi, type LiveMapBox } from "./liveMapApi";
import { LIVE_MAP_ON } from "./liveMapOn";

/**
 * Who is on the part of the Live map on screen (TASK-592 part D, ADR-0456):
 * GET /live-map when the map shows a box, again when the box changes and
 * every VIEW_EVERY_MS while the map is open and the app on screen, and when
 * the app comes back to it (as the Feed's row of lives, TASK-499). A map
 * that keeps moving asks at most once every MOVE_GAP_MS, with the last box
 * it stopped on. When the API says how long to wait (Retry-After, on too
 * many requests) nothing is asked until then, whatever the map does.
 *
 * What comes is held here while the map is open and nowhere else: nothing
 * on the phone's disk, nothing in a log; and not for long, when no more
 * comes (DOTS_LAST_MS). With the Live map off
 * (`LIVE_MAP_ON`) nothing is asked at all.
 */

/** As often as the API's contract says the map is read. */
export const VIEW_EVERY_MS = LIVE_MAP_VIEW_EVERY_S * 1000;
/** Between two requests of a map under a finger: with the round above, well
 * under the 30 requests a minute the API allows. */
export const MOVE_GAP_MS = 2500;
/** After this many requests gone wrong in a row the dots are taken away:
 * where somebody was a minute ago is not where they are. */
export const FAILED_MOST = 2;
/** And so are dots asked for longer ago than this, whatever became of the
 * requests since: on a map that keeps moving with a silent connection each
 * gives way to the next, and none fails. Over two rounds, so that one of
 * them may fail. */
export const DOTS_LAST_MS = 2.5 * VIEW_EVERY_MS;
/** The longest wait taken from the API: a wrong header must not leave the
 * map silent for good. */
export const REST_MOST_MS = 5 * 60 * 1000;

export type LiveMapState = {
  dots: LiveMapDot[];
  /** More people in the box than one answer holds: zoom in. */
  more: boolean;
  /** The last request went wrong: what is shown may be a little old. */
  stale: boolean;
  /** The API has answered for this map, well or not: before that an empty
   * map says nothing about who is out. */
  answered: boolean;
};

const EMPTY: LiveMapState = { dots: [], more: false, stale: false, answered: false };

/** What came, and for which account's map: another one starts empty. */
type Held = Omit<LiveMapState, "answered"> & { of: LiveMapApi | null };
const NOTHING: Held = { dots: [], more: false, stale: false, of: null };

/** `api` the same object between renders (useMemo), null without an account
 * or with the map closed; `box` the same object until the map moves, null
 * before it told one. */
export function useLiveMap(
  api: LiveMapApi | null,
  box: LiveMapBox | null,
  on: boolean = LIVE_MAP_ON,
  /** The session is over, says the server: nothing more is asked. */
  onSessionEnded?: () => void,
): LiveMapState {
  const [held, setHeld] = useState<Held>(NOTHING);
  const shown = useRef(box);
  /** The box of the last request made. */
  const asked = useRef<LiveMapBox | null>(null);
  const ask = useRef<(() => void) | null>(null);
  const over = useRef(onSessionEnded);

  // First of the effects: the others read the box the map shows now.
  useEffect(() => {
    shown.current = box;
  }, [box]);
  useEffect(() => {
    over.current = onSessionEnded;
  }, [onSessionEnded]);

  useEffect(() => {
    if (!on || api === null) {
      return;
    }
    let open = true;
    let onScreen = true;
    /** A request went a moment ago: the next waits for the gap to end. */
    let cooling: ReturnType<typeof setTimeout> | null = null;
    let waiting = false;
    /** The API said to wait: nothing is asked until this ends. */
    let resting: ReturnType<typeof setTimeout> | null = null;
    let sent = 0;
    /** The last request is still on its way. */
    let asking = false;
    let failed = 0;
    /** When the request that brought the dots shown left; null with none. */
    let askedAt: number | null = null;
    /** By the phone's clock, that may have been set back since. */
    const tooOld = (at: number) => {
      const age = Date.now() - at;
      return age < 0 || age > DOTS_LAST_MS;
    };

    const round = async () => {
      const now = shown.current;
      const request = now === null ? null : fetchLiveMap(api, now);
      if (request === null) {
        return;
      }
      asked.current = now;
      cooling = setTimeout(() => {
        cooling = null;
        if (waiting) {
          waiting = false;
          next();
        }
      }, MOVE_GAP_MS);
      sent += 1;
      const mine = sent;
      const left = Date.now();
      asking = true;
      const answer = await request;
      // A later request answers for the map as it is now.
      if (!open || mine !== sent) {
        return;
      }
      asking = false;
      if (answer.kind === "ok") {
        failed = 0;
        if (tooOld(left)) {
          // The phone had put the app to sleep, and reads it only now: it
          // says where people were then. Back in front, another one leaves.
          return;
        }
        askedAt = left;
        const { dots, more } = answer.value;
        setHeld({ dots, more, stale: false, of: api });
        return;
      }
      if (sessionEnded(answer)) {
        // Not «No connection», and the next round would hear the same.
        open = false;
        over.current?.();
        return;
      }
      failed += 1;
      const rest =
        answer.kind === "api_error" && answer.retryAfterS !== null
          ? Math.min(answer.retryAfterS * 1000, REST_MOST_MS)
          : 0;
      if (rest > 0) {
        if (resting !== null) {
          clearTimeout(resting);
        }
        resting = setTimeout(() => {
          resting = null;
          next();
        }, rest);
        // A wait longer than a round: what is drawn would be too old.
        if (rest > VIEW_EVERY_MS) {
          failed = Math.max(failed, FAILED_MOST);
        }
      }
      setHeld((before) =>
        failed >= FAILED_MOST || before.of !== api
          ? { dots: [], more: false, stale: true, of: api }
          : { ...before, stale: true },
      );
    };
    const next = () => {
      if (!open || !onScreen || resting !== null) {
        return;
      }
      if (cooling !== null) {
        waiting = true;
        return;
      }
      void round();
    };

    ask.current = next;
    next();
    const timer = setInterval(() => {
      // Here, not in `next`: that one may have to wait.
      if (open && onScreen && askedAt !== null && tooOld(askedAt)) {
        askedAt = null;
        setHeld({ dots: [], more: false, stale: true, of: api });
      }
      // One on its way answers, or is cut, before the next round: another
      // now would take its place, and start the wait again.
      if (!asking) {
        next();
      }
    }, VIEW_EVERY_MS);
    // Behind another app nobody sees the map: no request until it is back.
    const subscription = AppState.addEventListener("change", (to) => {
      const was = onScreen;
      onScreen = to === "active";
      if (onScreen && !was) {
        if (askedAt !== null && tooOld(askedAt)) {
          // Nothing is known yet, and nothing has gone wrong.
          askedAt = null;
          setHeld(NOTHING);
        }
        next();
      }
    });
    return () => {
      open = false;
      ask.current = null;
      asked.current = null;
      clearInterval(timer);
      if (cooling !== null) {
        clearTimeout(cooling);
      }
      if (resting !== null) {
        clearTimeout(resting);
      }
      subscription.remove();
    };
  }, [api, on]);

  // The map stopped on another box.
  useEffect(() => {
    if (box !== asked.current) {
      ask.current?.();
    }
  }, [box]);

  // Off, closed, or another account's: nothing of what was held shows.
  return useMemo(() => {
    if (!on || api === null || held.of !== api) {
      return EMPTY;
    }
    const { dots, more, stale } = held;
    return { dots, more, stale, answered: true };
  }, [api, held, on]);
}
