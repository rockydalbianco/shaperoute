import { useCallback, useMemo } from "react";

import type { GolfUnderWay } from "../golf/golfState";
import type { BasketUnderWay } from "../match/basketState";
import type { MatchUnderWay } from "../match/matchState";
import type { TennisUnderWay } from "../match/tennisState";
import type { LiveMatch } from "./watchMatch";
import { useWatchMatch, type WatchMatchProps } from "./useWatchMatch";

/**
 * The match being recorded, on the Apple Watch (TASK-552 part F1c): one
 * line in MatchLive.tsx, BasketLive.tsx and TennisLive.tsx gives the match
 * of their screen to useWatchMatch, and a tap from the wrist to their
 * `update`, which keeps it as the phone's buttons do. A match indoors,
 * without a recording, has no workout on the watch and no such line.
 */

type Update<M> = (change: (match: M) => M) => void;
type Options = Pick<WatchMatchProps, "link" | "on" | "now">;

/** The hook for one kind of match: the card goes again only when the
 * match changes, not at each render. */
function useWatchOf<M>(
  match: M,
  update: Update<M>,
  wrap: (match: M) => LiveMatch,
  unwrap: (live: LiveMatch) => M | null,
  options: Options,
): void {
  const live = useMemo(() => wrap(match), [match, wrap]);
  const onChange = useCallback(
    (next: LiveMatch) => {
      const changed = unwrap(next);
      if (changed !== null) {
        update(() => changed);
      }
    },
    [update, unwrap],
  );
  useWatchMatch({ live, onChange, ...options });
}

const footballOf = (match: MatchUnderWay): LiveMatch => ({ kind: "football", match });
const basketOf = (match: BasketUnderWay): LiveMatch => ({ kind: "basketball", match });
const tennisOf = (match: TennisUnderWay): LiveMatch => ({ kind: "tennis", match });

const fromFootball = (live: LiveMatch): MatchUnderWay | null =>
  live.kind === "football" ? live.match : null;
const fromBasket = (live: LiveMatch): BasketUnderWay | null =>
  live.kind === "basketball" ? live.match : null;
const fromTennis = (live: LiveMatch): TennisUnderWay | null =>
  live.kind === "tennis" ? live.match : null;

/** Football and five-a-side (MatchLive.tsx). */
export function useWatchFootball(
  match: MatchUnderWay,
  update: Update<MatchUnderWay>,
  options: Options = {},
): void {
  useWatchOf(match, update, footballOf, fromFootball, options);
}

/** Basketball (BasketLive.tsx). */
export function useWatchBasket(
  match: BasketUnderWay,
  update: Update<BasketUnderWay>,
  options: Options = {},
): void {
  useWatchOf(match, update, basketOf, fromBasket, options);
}

/** A round of golf (GolfLive.tsx, part F4): none until the player starts
 * it on the phone, and then nothing is sent. */
export function useWatchGolf(
  round: GolfUnderWay | null,
  update: Update<GolfUnderWay>,
  options: Options = {},
): void {
  const live = useMemo<LiveMatch | null>(
    () => (round === null ? null : { kind: "golf", match: round }),
    [round],
  );
  const onChange = useCallback(
    (next: LiveMatch) => {
      if (next.kind === "golf") {
        update(() => next.match);
      }
    },
    [update],
  );
  useWatchMatch({ live, onChange, ...options });
}

/** Tennis and padel (TennisLive.tsx). */
export function useWatchTennis(
  match: TennisUnderWay,
  update: Update<TennisUnderWay>,
  options: Options = {},
): void {
  useWatchOf(match, update, tennisOf, fromTennis, options);
}
