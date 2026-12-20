import { newBasket, withBasketSetup } from "../match/basketState";
import { COURT_MATCHES_ON } from "../match/courtOn";
import { isBasketMatch, isTennisMatch } from "../match/courtSport";
import { loadCourtMatch, saveCourtMatch } from "../match/courtStore";
import { belongsToRun, newMatch, withSetup } from "../match/matchState";
import { isMatchSport } from "../match/matchSport";
import { loadMatch, saveMatch } from "../match/matchStore";
import { newTennis, withTennisSetup } from "../match/tennisState";
import { loadTennisMatch, saveTennisMatch } from "../match/tennisStore";
import { applyWatchMessage, type LiveMatch, NO_LEDGER } from "./watchMatch";
import { WATCH_MATCH_ON } from "./watchMatchOn";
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
 * workout changes nothing either. Football and basketball taps come
 * without a minute (no half was whistled); tennis and padel begin their
 * first set with the workout.
 */

/** The sport of the match `track` is, as the end shows it, or null. */
type SeedSport = "football" | "basketball" | "tennis";

function seedSportOf(activity: string, courtOn: boolean): SeedSport | null {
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
): LiveMatch | null {
  const taps = track.matchTaps ?? [];
  const sport = seedSportOf(track.activity, courtOn);
  if (taps.length === 0 || sport === null) {
    return null;
  }
  const start = track.startedAtMs;
  let live: LiveMatch;
  if (sport === "football" && isMatchSport(track.activity)) {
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

type Kept = { startedMs: number; endedMs: number | null } | null;

/** Whether `kept`, the match the phone keeps, stays: it is this
 * recording's, or newer than it. */
function keeps(kept: Kept, track: WatchTrack, nowMs: number): boolean {
  if (kept === null) {
    return false;
  }
  if (kept.startedMs > track.endedAtMs) {
    return true;
  }
  const { fixes } = track;
  const first = fixes[0]?.timeMs ?? null;
  const last = fixes[fixes.length - 1]?.timeMs ?? null;
  return belongsToRun(
    { ...newMatch("football", kept.startedMs), endedMs: kept.endedMs },
    first,
    last,
    nowMs,
  );
}

/**
 * Before the workout `track` of the watch opens: its taps become the match
 * under way of its sport, unless the phone keeps one of this recording or
 * a newer one. True when a match was written.
 */
export function seedWatchMatch(
  track: WatchTrack,
  {
    on = WATCH_MATCH_ON,
    courtOn = COURT_MATCHES_ON,
    nowMs = Date.now(),
  }: { on?: boolean; courtOn?: boolean; nowMs?: number } = {},
): boolean {
  if (!on || track.fixes.length === 0) {
    // Without a position the end does not find the match of the recording
    // (belongsToRun): the taps stay out, as before part F.
    return false;
  }
  const live = matchOfWatchTrack(track, courtOn);
  if (live === null) {
    return false;
  }
  switch (live.kind) {
    case "football":
      return !keeps(loadMatch(), track, nowMs) && saveMatch(live.match);
    case "basketball":
      return !keeps(loadCourtMatch(), track, nowMs) && saveCourtMatch(live.match);
    case "tennis":
      return !keeps(loadTennisMatch(), track, nowMs) && saveTennisMatch(live.match);
  }
}
