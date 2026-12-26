import { golfBelongsToRun, newGolfRound } from "../golf/golfState";
import { isGolfRound } from "../golf/golfMode";
import { GOLF_ON } from "../golf/golfOn";
import { loadGolfRound, saveGolfRound } from "../golf/golfStore";
import { basketBelongsToRun, newBasket, withBasketSetup } from "../match/basketState";
import { COURT_MATCHES_ON } from "../match/courtOn";
import { isBasketMatch, isTennisMatch } from "../match/courtSport";
import { loadCourtMatch, saveCourtMatch } from "../match/courtStore";
import { belongsToRun, newMatch, withSetup } from "../match/matchState";
import { isMatchSport } from "../match/matchSport";
import { loadMatch, saveMatch } from "../match/matchStore";
import { spanInFile } from "../match/matchWaiting";
import { newTennis, tennisBelongsToRun, withTennisSetup } from "../match/tennisState";
import { loadTennisMatch, saveTennisMatch } from "../match/tennisStore";
import {
  untouchedBasket,
  untouchedGolf,
  untouchedMatch,
  untouchedTennis,
} from "../match/untouched";
import { applyWatchMessage, type LiveMatch, NO_LEDGER } from "./watchMatch";
import { WATCH_MATCH_ON } from "./watchMatchOn";
import { trackOf } from "./watchRun";
import type { WatchTrack } from "./watchTrack";

/**
 * A match recorded with the watch alone (TASK-552 part F1b; the user's
 * choices of 2026-12-16 and 2026-12-17): before the phone opens the
 * workout, its taps on the wrist become the match under way of its sport,
 * so the match's end finds them counted, as after a match recorded with
 * the phone. The result and the names are written there, as always; the
 * teams stay empty (the end has no field for them).
 *
 * Never a second match: when one of this workout is there and was played
 * (the workout opened before, or the match recorded with the phone too, the
 * wrist's taps come to it already), nothing changes; so a second call for
 * the same workout changes nothing either. One never touched gives way to
 * the taps. The match of a run of the phone not saved yet is never lost to
 * the watch's: it waits in its file for the end of that run (part F6h,
 * match/matchWaiting.ts). Football and basketball taps come without a
 * minute (no half was whistled); tennis and padel begin their first set
 * with the workout; a round of golf (part F4) has its strokes on the holes
 * the wrist went to, its pars set at the end.
 */

/** The sport of the match `track` is, as the end shows it, or null. */
type SeedSport = "football" | "basketball" | "tennis" | "golf";

function seedSportOf(
  activity: string,
  courtOn: boolean,
  golfOn: boolean,
): SeedSport | null {
  if (isGolfRound(activity, golfOn)) {
    return "golf";
  }
  if (isMatchSport(activity)) {
    return "football";
  }
  if (isBasketMatch(activity, courtOn)) {
    return "basketball";
  }
  if (isTennisMatch(activity, courtOn)) {
    return "tennis";
  }
  return null;
}

/** The match of `track` with its taps, from nothing. */
export function matchOfWatchTrack(
  track: WatchTrack,
  courtOn: boolean = COURT_MATCHES_ON,
  golfOn: boolean = GOLF_ON,
): LiveMatch | null {
  const taps = track.matchTaps ?? [];
  const sport = seedSportOf(track.activity, courtOn, golfOn);
  if (taps.length === 0 || sport === null) {
    return null;
  }
  const start = track.startedAtMs;
  let live: LiveMatch;
  if (sport === "golf") {
    // The course is not known: 18 holes when the wrist went past the ninth,
    // else 9; the pars are set at the end, as for a course without them.
    live = {
      kind: "golf",
      match: newGolfRound(start, holesReached(taps) > 9 ? 18 : 9),
    };
  } else if (sport === "football" && isMatchSport(track.activity)) {
    live = {
      kind: "football",
      match: withSetup(newMatch(track.activity, start), {
        format: null,
        team: null,
        opponent: null,
        position: null,
      }),
    };
  } else if (sport === "basketball") {
    live = {
      kind: "basketball",
      match: withBasketSetup(newBasket(start), {
        team: null,
        opponent: null,
        position: null,
      }),
    };
  } else if (isTennisMatch(track.activity, courtOn)) {
    live = {
      kind: "tennis",
      match: withTennisSetup(
        newTennis(track.activity, start),
        { format: null, side: null, team: null, opponent: null },
        start,
      ),
    };
  } else {
    return null;
  }
  // In the order they were pressed: one that waited on the wrist counts at
  // its time, as on the phone.
  const ordered = [...taps].sort((a, b) => a.atMs - b.atMs);
  let ledger = NO_LEDGER;
  for (const one of ordered) {
    const next = applyWatchMessage(
      live,
      ledger,
      { type: "matchTap", id: one.id, key: one.key, atMs: one.atMs, at: one.atMs },
      track.endedAtMs,
    );
    live = next.live;
    ledger = next.ledger;
  }
  return live;
}

/** The farthest hole the wrist's taps went to. */
function holesReached(taps: readonly { key: string }[]): number {
  let hole = 1;
  let most = 1;
  for (const one of taps) {
    hole = Math.max(
      1,
      hole + (one.key === "next_hole" ? 1 : 0) - (one.key === "previous_hole" ? 1 : 0),
    );
    most = Math.max(most, hole);
  }
  return most;
}

/**
 * A workout without a position has no first fix to be known by: its end
 * looks for a match of this very moment (match/runSpan.ts), and so would
 * take for its own the one of a run of the phone just stopped. With any
 * match in the file, it begins with one of its own, empty; its taps stay
 * out, as before part F.
 */
function beginWithoutGps(activity: string, courtOn: boolean, nowMs: number): void {
  if (isMatchSport(activity)) {
    if (loadMatch() !== null) {
      saveMatch(newMatch(activity, nowMs));
    }
  } else if (isBasketMatch(activity, courtOn)) {
    if (loadCourtMatch() !== null) {
      saveCourtMatch(newBasket(nowMs));
    }
  } else if (isTennisMatch(activity, courtOn) && loadTennisMatch() !== null) {
    saveTennisMatch(newTennis(activity, nowMs));
  }
}

type Belongs<M> = (match: M, firstMs: number, lastMs: number, nowMs: number) => boolean;

/**
 * Before the workout `track` of the watch opens: its taps become the match
 * under way of its sport, unless one of this workout is there already,
 * played. True when the watch's is there now.
 */
export function seedWatchMatch(
  track: WatchTrack,
  {
    on = WATCH_MATCH_ON,
    courtOn = COURT_MATCHES_ON,
    golfOn = GOLF_ON,
    nowMs = Date.now(),
  }: { on?: boolean; courtOn?: boolean; golfOn?: boolean; nowMs?: number } = {},
): boolean {
  // The fixes the end reads (watchRunOf).
  const { fixes } = trackOf(track);
  if (fixes.length === 0) {
    beginWithoutGps(track.activity, courtOn, nowMs);
    return false;
  }
  const live = on ? matchOfWatchTrack(track, courtOn, golfOn) : null;
  if (live === null) {
    return false;
  }
  const first = fixes[0].timeMs;
  const last = fixes[fixes.length - 1].timeMs;
  const run = spanInFile();
  /** Of the run of the phone in the file. */
  const ofPhone = <M>(one: M, belongs: Belongs<M>) =>
    run !== null && belongs(one, run[0], run[1], nowMs);
  /** Of this workout: begun with it, or by the phone, whose sheet may open
   * a few minutes before; never one of a workout stopped just before. */
  const ofThis = <M extends { startedMs: number }>(one: M, belongs: Belongs<M>) =>
    belongs(one, first, last, nowMs) &&
    (one.startedMs >= track.startedAtMs || ofPhone(one, belongs));
  // With the first fix the end finds the match also when it came more than
  // BEFORE_FIRST_FIX_MS after the start (TASK-700).
  const stamp = <M extends object>(match: M): M => ({ ...match, firstFixMs: first });
  switch (live.kind) {
    case "football": {
      const { match } = live;
      const there = loadMatch(
        (one) =>
          one.sport === match.sport &&
          !untouchedMatch(one) &&
          ofThis(one, belongsToRun),
      );
      return there === null && saveMatch(stamp(match));
    }
    case "basketball": {
      const there = loadCourtMatch(
        (one) => !untouchedBasket(one) && ofThis(one, basketBelongsToRun),
      );
      return there === null && saveCourtMatch(stamp(live.match));
    }
    case "tennis": {
      const { match } = live;
      const there = loadTennisMatch(
        (one) =>
          one.sport === match.sport &&
          !untouchedTennis(one) &&
          ofThis(one, tennisBelongsToRun),
      );
      return there === null && saveTennisMatch(stamp(match));
    }
    case "golf": {
      // Its file keeps one round alone: the phone's not saved yet stays,
      // and the wrist's strokes stay out. Golf is off in MuW.
      const kept = loadGolfRound();
      const stays =
        kept !== null &&
        !untouchedGolf(kept) &&
        (ofThis(kept, golfBelongsToRun) || ofPhone(kept, golfBelongsToRun));
      return !stays && saveGolfRound(stamp(live.match));
    }
  }
}
