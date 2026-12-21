import { useEffect, useRef } from "react";

import {
  applyWatchMessage,
  type LiveMatch,
  NO_LEDGER,
  watchMatchCard,
} from "./watchMatch";
import { type WatchLink, watchLink } from "./watchLink";
import { WATCH_MATCH_ON } from "./watchMatchOn";

/**
 * The match on the phone and the buttons on the Apple Watch (TASK-552 part
 * F, ADR-0436). While a match is recorded: the watch is sent what it is at
 * each change, and again when the watch's workout changes phase (its app
 * just opened, or its workout began); each tap and «Undo» from the wrist goes through
 * watchMatch.ts and back to the screen with `onChange`, which keeps the
 * match as the phone's buttons do; one that changes nothing is answered
 * with the match as it is, since the wrist has counted it already. Off (`WATCH_MATCH_ON`), without a watch
 * or without a match, nothing is sent and nothing taken.
 *
 * The taps already counted are remembered for the match on screen only:
 * a match opened again after the app closed starts a new count, as
 * WatchConnectivity hands each message over once.
 */
export type WatchMatchProps = {
  /** The match on screen; null when there is none. */
  live: LiveMatch | null;
  /** The match after a tap from the wrist: kept as a tap of the phone is. */
  onChange: (live: LiveMatch) => void;
  /** The tests put their own; none in Expo Go and in tests by default. */
  link?: WatchLink | null;
  on?: boolean;
  now?: () => number;
};

export function useWatchMatch({
  live,
  onChange,
  link = watchLink(),
  on = WATCH_MATCH_ON,
  now = Date.now,
}: WatchMatchProps): void {
  const liveRef = useRef(live);
  const onChangeRef = useRef(onChange);
  const nowRef = useRef(now);
  // The latest of each, for the listener: before the effects below.
  useEffect(() => {
    liveRef.current = live;
    onChangeRef.current = onChange;
    nowRef.current = now;
  });
  /** The taps counted, for the match that began at `startedMs`. */
  const ledgerRef = useRef({ startedMs: -1, ledger: NO_LEDGER });
  /** The watch's last phase: it sends its state every few seconds, and the
   * card goes again only when that changes (its app opened, or began). */
  const watchPhaseRef = useRef<string | null>(null);

  const active = on && link !== null && live !== null;

  // What the match is, at each change.
  useEffect(() => {
    if (!active || link === null || live === null) {
      return;
    }
    link.send({ type: "match", ...watchMatchCard(live), at: nowRef.current() });
  }, [active, link, live]);

  // The wrist's taps, and its state: then it may have just opened.
  useEffect(() => {
    if (!on || link === null) {
      return;
    }
    return link.listen((message) => {
      const current = liveRef.current;
      if (current === null) {
        return;
      }
      if (message.type === "state" && message.from === "watch") {
        if (watchPhaseRef.current === message.phase) {
          return;
        }
        watchPhaseRef.current = message.phase;
        link.send({ type: "match", ...watchMatchCard(current), at: nowRef.current() });
        return;
      }
      if (message.type !== "matchTap" && message.type !== "matchUndo") {
        return;
      }
      const kept = ledgerRef.current;
      const ledger =
        kept.startedMs === current.match.startedMs ? kept.ledger : NO_LEDGER;
      const result = applyWatchMessage(current, ledger, message, nowRef.current());
      ledgerRef.current = { startedMs: current.match.startedMs, ledger: result.ledger };
      if (result.live !== current) {
        liveRef.current = result.live;
        onChangeRef.current(result.live);
        return;
      }
      // Nothing changed: a tap the match does not take (a third yellow
      // card), one already counted, an «Undo» that came after a tap of the
      // phone. The wrist counted it at once on its own, and no change of
      // the match will send the card: it goes back now, to put it right.
      link.send({ type: "match", ...watchMatchCard(current), at: nowRef.current() });
    });
  }, [on, link]);
}
