import {
  type BasketUnderWay,
  BASKET_KINDS,
  basketCountOf,
  basketPhaseOf,
  basketTap,
  basketUndoLast,
} from "../match/basketState";
import {
  countOf,
  EVENT_KINDS,
  type MatchUnderWay,
  phaseOf,
  tap,
  undoLast,
} from "../match/matchState";
import {
  TENNIS_KINDS,
  type TennisSide,
  type TennisUnderWay,
  tennisCountOf,
  tennisPhaseOf,
  tennisPoint,
  tennisPointsOf,
  tennisScoreOf,
  tennisTap,
  tennisUndoLast,
} from "../match/tennisState";
import {
  currentHole,
  type GolfUnderWay,
  golfFairway,
  golfPutt,
  golfStroke,
  golfUndo,
  goToHole,
} from "../golf/golfState";
import type { WatchMatchCard, WatchMessage } from "./watchMessages";

/**
 * The match on the phone and the buttons on the wrist (TASK-552 part F,
 * ADR-0436; the user's choices of 2026-12-16: the phone's buttons, all of
 * them, also with the phone away). The phone keeps the match: the watch
 * sends taps and is sent what the match is, never a match of its own.
 *
 * A tap counts at the moment it was pressed on the wrist, not when it
 * arrives: one that waited for the phone to come near still has its
 * minute. It goes through the same functions as the phone's buttons, so
 * the limits are the same (a third yellow card is left out, and the next
 * card puts the wrist right). Pure: the hook (useWatchMatch.ts) sends and
 * keeps.
 */

/** A match the wrist can show, with the state of its sport. */
export type LiveMatch =
  | { kind: "football"; match: MatchUnderWay }
  | { kind: "basketball"; match: BasketUnderWay }
  | { kind: "tennis"; match: TennisUnderWay }
  | { kind: "golf"; match: GolfUnderWay };

/** The point buttons of tennis and padel, before the taps. */
const POINT_KEYS: readonly TennisSide[] = ["us", "them"];

/** The buttons of a round of golf (part F4): those of the phone's card. */
export const GOLF_WATCH_KEYS = [
  "stroke",
  "putt",
  "fairway_hit",
  "fairway_missed",
  "next_hole",
  "previous_hole",
] as const;

/** The two that move from hole to hole: «Undo» does not take them back. */
const GOLF_MOVES: readonly string[] = ["next_hole", "previous_hole"];

/** The buttons of the match, in the order the wrist shows them. */
export function watchKeysOf(live: LiveMatch): readonly string[] {
  switch (live.kind) {
    case "football":
      return EVENT_KINDS;
    case "basketball":
      return BASKET_KINDS;
    case "tennis":
      return [...POINT_KEYS, ...TENNIS_KINDS];
    case "golf":
      return GOLF_WATCH_KEYS;
  }
}

type Period = { fromMs: number | null; toMs: number | null };

/** Whether `atMs` is inside one of `periods`. */
function inside(periods: readonly Period[], atMs: number): boolean {
  return periods.some(
    (one) =>
      one.fromMs !== null &&
      atMs >= one.fromMs &&
      (one.toMs === null || atMs <= one.toMs),
  );
}

/** What the wrist shows of `live`. */
export function watchMatchCard(live: LiveMatch): WatchMatchCard {
  const keys = [...watchKeysOf(live)];
  switch (live.kind) {
    case "football": {
      const { match } = live;
      const phase = phaseOf(match);
      const [first, second] = match.halves;
      const firstMinutes =
        first === undefined
          ? 0
          : Math.floor(((first.toMs ?? first.fromMs) - first.fromMs) / 60_000);
      const on = phase === "first" ? first : phase === "second" ? second : undefined;
      return {
        sport: match.sport,
        keys,
        counts: EVENT_KINDS.map((kind) => countOf(match, kind)),
        phase:
          match.endedMs !== null || phase === "over"
            ? "over"
            : phase === "before"
              ? "before"
              : phase === "break"
                ? "break"
                : "period",
        period: match.halves.length,
        periodFromMs: match.endedMs === null ? (on?.fromMs ?? null) : null,
        baseMinutes: phase === "second" ? firstMinutes : 0,
        scoreUs: match.scoreUs,
        scoreThem: match.scoreThem,
        games: null,
      };
    }
    case "basketball": {
      const { match } = live;
      const phase = basketPhaseOf(match);
      const on =
        phase.kind === "quarter" && match.endedMs === null
          ? match.quarters[phase.number - 1]
          : undefined;
      return {
        sport: "basketball",
        keys,
        counts: BASKET_KINDS.map((kind) => basketCountOf(match, kind)),
        phase:
          match.endedMs !== null || phase.kind === "over"
            ? "over"
            : phase.kind === "before"
              ? "before"
              : phase.kind === "pause"
                ? "break"
                : "period",
        period: match.quarters.length,
        periodFromMs: on?.fromMs ?? null,
        baseMinutes: 0,
        scoreUs: match.scoreUs,
        scoreThem: match.scoreThem,
        games: null,
      };
    }
    case "tennis": {
      const { match } = live;
      const phase = tennisPhaseOf(match);
      const on =
        phase.kind === "set" && match.endedMs === null
          ? match.sets[phase.number - 1]
          : undefined;
      const games = { us: on?.us ?? 0, them: on?.them ?? 0 };
      // The sets over: the one on, not decided yet, counts for nobody; at
      // the end all of them, as the API counts.
      const score =
        match.endedMs !== null
          ? tennisScoreOf(match)
          : tennisScoreOf({
              ...match,
              sets: match.sets.filter((one) => one.toMs !== null),
            });
      return {
        sport: match.sport,
        keys,
        counts: [
          games.us,
          games.them,
          ...TENNIS_KINDS.map((kind) => tennisCountOf(match, kind)),
        ],
        phase:
          match.endedMs !== null || phase.kind === "over"
            ? "over"
            : phase.kind === "before"
              ? "before"
              : "period",
        period: phase.kind === "set" ? phase.number : match.sets.length,
        periodFromMs: on?.fromMs ?? null,
        baseMinutes: 0,
        scoreUs: score.us,
        scoreThem: score.them,
        games: on === undefined ? null : games,
        points: on === undefined ? { us: 0, them: 0 } : tennisPointsOf(match),
      };
    }
    case "golf": {
      const { match } = live;
      const hole = currentHole(match);
      const played = match.holes.filter((one) => one.strokes > 0);
      return {
        sport: "golf",
        keys,
        counts: [
          hole.strokes,
          hole.putts,
          hole.fairwayHit === true ? 1 : 0,
          hole.fairwayHit === false ? 1 : 0,
          0,
          0,
        ],
        phase: match.endedMs !== null ? "over" : "period",
        period: match.current,
        periodFromMs: null,
        baseMinutes: 0,
        scoreUs: played.reduce((sum, one) => sum + one.strokes, 0),
        scoreThem: played.reduce((sum, one) => sum + (one.par ?? 0), 0),
        games: null,
      };
    }
  }
}

/** The most tap ids kept, to count each tap once: more than a match holds,
 * also a long one of tennis counted by points (part F6). */
export const WATCH_TAPS_SEEN = 2000;

/** The wrist's taps already taken, and the last one, which «Undo» on the
 * wrist may take back while nothing came after it. */
export type WatchLedger = {
  seen: readonly string[];
  last: { id: string; size: number } | null;
};

export const NO_LEDGER: WatchLedger = { seen: [], last: null };

/** How many steps the match has: «Undo» takes back the last. */
function sizeOf(live: LiveMatch): number {
  switch (live.kind) {
    case "tennis":
      return live.match.steps.length;
    case "golf":
      return live.match.taps.length;
    default:
      return live.match.events.length;
  }
}

/** The last tap with its time put right: `atMs` inside a period, else none
 * (one pressed in a break counts, without a minute, as on the phone). */
function retimed<E extends { atMs: number | null }>(
  events: readonly E[],
  periods: readonly Period[],
  atMs: number,
): E[] {
  const last = events.length - 1;
  return events.map((event, index) =>
    index === last ? { ...event, atMs: inside(periods, atMs) ? atMs : null } : event,
  );
}

function tapped(live: LiveMatch, key: string, atMs: number): LiveMatch {
  switch (live.kind) {
    case "football": {
      const kind = EVENT_KINDS.find((one) => one === key);
      if (kind === undefined) {
        return live;
      }
      const next = tap(live.match, kind, atMs);
      return next === live.match
        ? live
        : {
            kind: "football",
            match: { ...next, events: retimed(next.events, next.halves, atMs) },
          };
    }
    case "basketball": {
      const kind = BASKET_KINDS.find((one) => one === key);
      if (kind === undefined) {
        return live;
      }
      const next = basketTap(live.match, kind, atMs);
      return next === live.match
        ? live
        : {
            kind: "basketball",
            match: { ...next, events: retimed(next.events, next.quarters, atMs) },
          };
    }
    case "tennis": {
      const side = POINT_KEYS.find((one) => one === key);
      if (side !== undefined) {
        const next = tennisPoint(live.match, side, atMs);
        return next === live.match ? live : { kind: "tennis", match: next };
      }
      const kind = TENNIS_KINDS.find((one) => one === key);
      if (kind === undefined) {
        return live;
      }
      const next = tennisTap(live.match, kind, atMs);
      return next === live.match
        ? live
        : {
            kind: "tennis",
            match: { ...next, events: retimed(next.events, next.sets, atMs) },
          };
    }
    case "golf": {
      const next = golfTapped(live.match, key);
      return next === live.match ? live : { kind: "golf", match: next };
    }
  }
}

function golfTapped(match: GolfUnderWay, key: string): GolfUnderWay {
  switch (key) {
    case "stroke":
      return golfStroke(match);
    case "putt":
      return golfPutt(match);
    case "fairway_hit":
      return golfFairway(match, true);
    case "fairway_missed":
      return golfFairway(match, false);
    case "next_hole":
      return goToHole(match, match.current + 1);
    case "previous_hole":
      return goToHole(match, match.current - 1);
    default:
      return match;
  }
}

function undone(live: LiveMatch): LiveMatch {
  switch (live.kind) {
    case "football":
      return { kind: "football", match: undoLast(live.match) };
    case "basketball":
      return { kind: "basketball", match: basketUndoLast(live.match) };
    case "tennis":
      return { kind: "tennis", match: tennisUndoLast(live.match) };
    case "golf":
      return { kind: "golf", match: golfUndo(live.match) };
  }
}

/** The time a tap from the wrist counts at: the watch's, no earlier than
 * the match and no later than now (the two clocks may differ a little). */
function clampedAt(live: LiveMatch, atMs: number, nowMs: number): number {
  return Math.min(Math.max(atMs, live.match.startedMs), nowMs);
}

/**
 * `message` from the watch applied to `live`: a tap counted once, an
 * «Undo» only of the last tap of the wrist while nothing came after it.
 * Any other message, or one that changes nothing, gives `live` back as it
 * was.
 */
export function applyWatchMessage(
  live: LiveMatch,
  ledger: WatchLedger,
  message: WatchMessage,
  nowMs: number,
): { live: LiveMatch; ledger: WatchLedger } {
  if (message.type === "matchTap") {
    if (ledger.seen.includes(message.id)) {
      return { live, ledger };
    }
    const seen = [...ledger.seen, message.id].slice(-WATCH_TAPS_SEEN);
    const next = tapped(live, message.key, clampedAt(live, message.atMs, nowMs));
    if (next === live) {
      return { live, ledger: { ...ledger, seen } };
    }
    // A move to another hole is not a tap «Undo» takes back, and after it
    // the wrist's «Undo» waits for the next tap (the phone's card still
    // takes back any).
    const last = GOLF_MOVES.includes(message.key)
      ? null
      : { id: message.id, size: sizeOf(next) };
    return { live: next, ledger: { seen, last } };
  }
  if (message.type === "matchUndo") {
    const { last } = ledger;
    if (last === null || last.id !== message.id || last.size !== sizeOf(live)) {
      return { live, ledger };
    }
    return { live: undone(live), ledger: { ...ledger, last: null } };
  }
  return { live, ledger };
}
