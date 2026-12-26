import { newGolfRound } from "../golf/golfState";
import { isGolfRound } from "../golf/golfMode";
import { GOLF_ON } from "../golf/golfOn";
import { loadGolfRound, putGolfRoundInFront, saveGolfRound } from "../golf/golfStore";
import { newBasket, withBasketSetup } from "../match/basketState";
import { COURT_MATCHES_ON } from "../match/courtOn";
import { isBasketMatch, isTennisMatch } from "../match/courtSport";
import {
  loadCourtMatch,
  putCourtMatchInFront,
  saveCourtMatch,
} from "../match/courtStore";
import { belongsToRun, newMatch, withSetup } from "../match/matchState";
import { isMatchSport } from "../match/matchSport";
import { loadMatch, putMatchInFront, saveMatch } from "../match/matchStore";
import { newTennis, withTennisSetup } from "../match/tennisState";
import {
  loadTennisMatch,
  putTennisMatchInFront,
  saveTennisMatch,
} from "../match/tennisStore";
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
 * Never a second match: when the phone already keeps one of this
 * recording (it recorded the match too, and the wrist's taps came to it
 * already) or a newer one, nothing changes; so a second call for the same
 * workout changes nothing either. An older one, played and not saved yet,
 * is never written over (part F6): it stays in its file for the end of its
 * own run, and the watch's is shown in front of it (matchInFront.ts).
 * Football and basketball taps come
 * without a minute (no half was whistled); tennis and padel begin their
 * first set with the workout; a round of golf (part F4) has its strokes on
 * the holes the wrist went to, its pars set at the end.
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

type KeptMatch = { startedMs: number; endedMs: number | null; firstFixMs?: number };
type Kept = KeptMatch | null;

/** Whether `kept`, the match the phone keeps, stays: it is this
 * recording's, or newer than it. */
function keeps(kept: Kept, track: WatchTrack, nowMs: number): boolean {
  if (kept === null) {
    return false;
  }
  if (kept.startedMs > track.endedAtMs) {
    return true;
  }
  // The fixes the end reads (watchRunOf), as for the stamp (TASK-700).
  const { fixes } = trackOf(track);
  const first = fixes[0]?.timeMs ?? null;
  const last = fixes[fixes.length - 1]?.timeMs ?? null;
  return belongsToRun(
    {
      ...newMatch("football", kept.startedMs),
      endedMs: kept.endedMs,
      ...(kept.firstFixMs !== undefined ? { firstFixMs: kept.firstFixMs } : {}),
    },
    first,
    last,
    nowMs,
  );
}

/**
 * Before the workout `track` of the watch opens: its taps become the match
 * under way of its sport, unless the phone keeps one of this recording or
 * a newer one. True when the watch's is there now.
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
  if (!on || track.fixes.length === 0) {
    // Without a position the end does not find the match of the recording
    // (belongsToRun): the taps stay out, as before part F.
    return false;
  }
  const live = matchOfWatchTrack(track, courtOn, golfOn);
  if (live === null) {
    return false;
  }
  // The first fix the phone keeps of the workout, the one its end reads
  // (watchRunOf): with it the end finds the match when the watch's first
  // fix came more than BEFORE_FIRST_FIX_MS after the start (TASK-700).
  const first = trackOf(track).fixes[0]?.timeMs;
  const stamp = <M extends object>(match: M): M =>
    first === undefined ? match : { ...match, firstFixMs: first };
  /** `match` as the one under way, over `kept` or in front of it. */
  const seed = <M extends KeptMatch>(
    match: M,
    kept: M | null,
    untouched: (match: M) => boolean,
    save: (match: M) => boolean,
    putInFront: (match: M) => void,
  ): boolean => {
    if (keeps(kept, track, nowMs)) {
      return false;
    }
    if (kept === null || untouched(kept)) {
      return save(stamp(match));
    }
    putInFront(stamp(match));
    return true;
  };
  switch (live.kind) {
    case "football":
      return seed(live.match, loadMatch(), untouchedMatch, saveMatch, putMatchInFront);
    case "basketball":
      return seed(
        live.match,
        loadCourtMatch(),
        untouchedBasket,
        saveCourtMatch,
        putCourtMatchInFront,
      );
    case "tennis":
      return seed(
        live.match,
        loadTennisMatch(),
        untouchedTennis,
        saveTennisMatch,
        putTennisMatchInFront,
      );
    case "golf":
      return seed(
        live.match,
        loadGolfRound(),
        untouchedGolf,
        saveGolfRound,
        putGolfRoundInFront,
      );
  }
}
