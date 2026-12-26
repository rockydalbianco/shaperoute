import {
  COURT_FOULS_MAX,
  COURT_POINTS,
  COURT_RULES,
  COURT_SCORE_MAX,
  type CourtMatchRequest,
  MATCH_EVENTS_MAX,
  type MatchPitch,
} from "@shaperoute/shared-types";

import { courtRequestPart } from "./courtMap";
import { BEFORE_FIRST_FIX_MS, cleanName } from "./matchState";
import {
  addTeamPoint,
  type LiveScore,
  markScore,
  undoScore,
  undoWhistle,
  withOwnPoints,
} from "./play/liveScore";
import { placeOfTap, type SentPeriod } from "./tapTimes";

/**
 * A basketball match as it goes (TASK-552 part D2a, ADR-0436, part 0
 * choices 4, 5 and 6): what the player set before the first whistle, the
 * four quarters, the six taps, and at the end the score. As a football
 * match (matchState.ts), whose file is left as it is: times are the phone's
 * clock, in milliseconds; the request for the API (`basketRequest`) turns
 * them into seconds since the run began, inside the limits the API takes
 * (court_matches.py), so that a match is never refused for a clock a little
 * off.
 *
 * No overtime here, though the API takes two: the user chose four quarters,
 * and the final score is written by hand all the same.
 *
 * Pure: courtStore.ts keeps it in a file, the cards show it.
 */

const RULES = COURT_RULES.basketball;

export type BasketKind = (typeof RULES)["kinds"][number];
export type BasketPosition = (typeof RULES)["positions"][number];

export const BASKET_KINDS: readonly BasketKind[] = RULES.kinds;
export const BASKET_POSITIONS: readonly BasketPosition[] = RULES.positions;
export const QUARTERS = 4;

/** Before the whistle: each may stay empty («Done» with nothing chosen). */
export type BasketSetup = {
  team: string | null;
  opponent: string | null;
  position: BasketPosition | null;
};

/** A quarter, from its whistle to its whistle; `toMs` null while it is on. */
export type LiveQuarter = { fromMs: number; toMs: number | null };

/** A tap: when, or null for one added at the end with + / −. */
export type BasketEvent = {
  kind: BasketKind;
  atMs: number | null;
  /** What it raised «Us» by on the playing screen (part N3, liveScore.ts);
   * absent from anywhere else. */
  raised?: number;
};

export type BasketUnderWay = {
  sport: "basketball";
  /** When the sheet opened, at the start of the recording. */
  startedMs: number;
  /** The time of the recording's first fix, kept as it comes (TASK-700):
   * the match is that recording's even when the GPS took more than
   * BEFORE_FIRST_FIX_MS after the sheet (a sports hall). Absent in a match
   * kept before, and before the first fix. */
  firstFixMs?: number;
  /** False until «Done» on the sheet before the whistle. */
  set: boolean;
  setup: BasketSetup;
  quarters: LiveQuarter[];
  events: BasketEvent[];
  scoreUs: number;
  scoreThem: number;
  /** When its recording stopped, for its end; null while it goes on. */
  endedMs: number | null;
  /** The points «Us» went up on its own, to the player's points: taken back
   * with the tap that raised them. */
  raisedUs: number;
  /** Whether the end of the recording closed the quarter that was on:
   * «Keep running» opens it again. */
  closedAtEnd: boolean;
  /** The court it was played on (part J2), found at the end: absent
   * before it was asked, null when none was found (two taps then). */
  court?: MatchPitch | null;
  /** The seconds in each zone of its heat map (part J2, courtMap.ts),
   * worked out at the end; absent or null without a court. */
  heat?: number[] | null;
  /** The points of the two teams touched on the playing screen (part N3),
   * and the score at the start of each quarter: absent without it. */
  teamPoints?: LiveScore["teamPoints"];
  marks?: LiveScore["marks"];
};

/** Where the match is: before the first whistle, in a quarter, in the pause
 * after one, or over after the fourth. */
export type BasketPhase =
  | { kind: "before" }
  | { kind: "quarter"; number: number }
  | { kind: "pause"; after: number }
  | { kind: "over" };

const NO_SETUP: BasketSetup = { team: null, opponent: null, position: null };

export function newBasket(nowMs: number): BasketUnderWay {
  return {
    sport: "basketball",
    startedMs: nowMs,
    set: false,
    setup: NO_SETUP,
    quarters: [],
    events: [],
    scoreUs: 0,
    scoreThem: 0,
    endedMs: null,
    raisedUs: 0,
    closedAtEnd: false,
  };
}

/**
 * Whether `match` is the one of the recording whose fixes go from `firstMs`
 * to `lastMs` (null both before the first fix, at `nowMs`): one of a
 * recording discarded before, or of another day, is not.
 */
export function basketBelongsToRun(
  match: BasketUnderWay,
  firstMs: number | null,
  lastMs: number | null,
  nowMs: number,
): boolean {
  if (firstMs === null || lastMs === null) {
    return match.endedMs === null && nowMs - match.startedMs <= BEFORE_FIRST_FIX_MS;
  }
  if (match.firstFixMs === firstMs) {
    return true;
  }
  return match.startedMs >= firstMs - BEFORE_FIRST_FIX_MS && match.startedMs <= lastMs;
}

/** The setup chosen: names as the API keeps them, a position of the five. */
export function withBasketSetup(
  match: BasketUnderWay,
  setup: BasketSetup,
): BasketUnderWay {
  const position =
    setup.position !== null && BASKET_POSITIONS.includes(setup.position)
      ? setup.position
      : null;
  return {
    ...match,
    set: true,
    setup: {
      team: cleanName(setup.team),
      opponent: cleanName(setup.opponent),
      position,
    },
  };
}

export function basketPhaseOf(match: BasketUnderWay): BasketPhase {
  const count = match.quarters.length;
  if (count === 0) {
    return { kind: "before" };
  }
  if (match.quarters[count - 1].toMs === null) {
    return { kind: "quarter", number: count };
  }
  return count >= QUARTERS ? { kind: "over" } : { kind: "pause", after: count };
}

/** The whistle: starts the next quarter, or ends the one on. Nothing after
 * the fourth quarter's end. */
export function basketWhistle(match: BasketUnderWay, nowMs: number): BasketUnderWay {
  const phase = basketPhaseOf(match);
  if (phase.kind === "before" || phase.kind === "pause") {
    const last = match.quarters[match.quarters.length - 1];
    const from = Math.max(nowMs, last?.toMs ?? 0);
    return { ...match, quarters: [...match.quarters, { fromMs: from, toMs: null }] };
  }
  if (phase.kind === "quarter") {
    return { ...match, quarters: closeOpen(match.quarters, nowMs) };
  }
  return match;
}

function closeOpen(quarters: LiveQuarter[], nowMs: number): LiveQuarter[] {
  return quarters.map((quarter) =>
    quarter.toMs === null
      ? { ...quarter, toMs: Math.max(nowMs, quarter.fromMs) }
      : quarter,
  );
}

/** At the end of the recording: a quarter still on ends with it, and the
 * match remembers it did. */
export function endBasket(match: BasketUnderWay, nowMs: number): BasketUnderWay {
  const on = match.quarters.some((quarter) => quarter.toMs === null);
  return {
    ...match,
    quarters: closeOpen(match.quarters, nowMs),
    endedMs: nowMs,
    closedAtEnd: on,
  };
}

/** Back from the end with «Keep running»: the quarter the end closed goes
 * on, the minutes stopped counted in it, as in football (matchState.ts). */
export function resumeBasket(match: BasketUnderWay): BasketUnderWay {
  const last = match.quarters.length - 1;
  const quarters =
    match.closedAtEnd && last >= 0
      ? match.quarters.map((quarter, index) =>
          index === last ? { ...quarter, toMs: null } : quarter,
        )
      : match.quarters;
  return { ...match, quarters, endedMs: null, closedAtEnd: false };
}

/** What a tap is worth: 2, 3, 1 for a basket, nothing for the others. */
export function pointsOfKind(kind: BasketKind): number {
  return kind === "two" || kind === "three" || kind === "free_throw"
    ? COURT_POINTS[kind]
    : 0;
}

export function basketCountOf(match: BasketUnderWay, kind: BasketKind): number {
  return match.events.filter((event) => event.kind === kind).length;
}

/** The player's own points: the least the team scored. */
export function basketPointsOf(match: BasketUnderWay): number {
  return match.events.reduce((sum, event) => sum + pointsOfKind(event.kind), 0);
}

/** Whether + adds one more: no more taps than the API takes in a match, no
 * more fouls than a player has, no more points than a team's score holds. */
export function basketCanAdd(match: BasketUnderWay, kind: BasketKind): boolean {
  if (match.events.length >= MATCH_EVENTS_MAX) {
    return false;
  }
  if (kind === "foul") {
    return basketCountOf(match, kind) < COURT_FOULS_MAX;
  }
  return basketPointsOf(match) + pointsOfKind(kind) <= COURT_SCORE_MAX;
}

/** A tap during the match: timed inside a quarter, untimed in a pause or
 * before the whistle. */
export function basketTap(
  match: BasketUnderWay,
  kind: BasketKind,
  nowMs: number,
): BasketUnderWay {
  if (!basketCanAdd(match, kind)) {
    return match;
  }
  const timed = basketPhaseOf(match).kind === "quarter";
  const events = [...match.events, { kind, atMs: timed ? nowMs : null }];
  return raiseScore({ ...match, events });
}

/** Takes the last tap away (a tap by mistake), and the points it raised. */
export function basketUndoLast(match: BasketUnderWay): BasketUnderWay {
  const last = match.events[match.events.length - 1];
  return last === undefined
    ? match
    : lowerScore({ ...match, events: match.events.slice(0, -1) }, last.kind);
}

/** The summary's + / −: + adds one without a time; − takes one away, one
 * without a time first, else the last of its kind. */
export function basketChangeCount(
  match: BasketUnderWay,
  kind: BasketKind,
  delta: 1 | -1,
): BasketUnderWay {
  if (delta === 1) {
    return basketCanAdd(match, kind)
      ? raiseScore({ ...match, events: [...match.events, { kind, atMs: null }] })
      : match;
  }
  const untimed = lastIndexWhere(
    match.events,
    (event) => event.kind === kind && event.atMs === null,
  );
  const index =
    untimed !== -1
      ? untimed
      : lastIndexWhere(match.events, (event) => event.kind === kind);
  return index === -1
    ? match
    : lowerScore(
        { ...match, events: match.events.filter((_, i) => i !== index) },
        kind,
      );
}

/** The last index of what `test` says, or -1: as `findLastIndex`, which
 * not every engine of the phones has. */
function lastIndexWhere<T>(list: readonly T[], test: (item: T) => boolean): number {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (test(list[i])) {
      return i;
    }
  }
  return -1;
}

/** The team scored at least the player's points: what «Us» goes up on its
 * own is remembered, to take it back with its tap. */
function raiseScore(match: BasketUnderWay): BasketUnderWay {
  const scoreUs = Math.max(match.scoreUs, basketPointsOf(match));
  if (scoreUs === match.scoreUs) {
    return match;
  }
  return { ...match, scoreUs, raisedUs: match.raisedUs + scoreUs - match.scoreUs };
}

/** A basket taken away: the points it raised on its own go too, never
 * under the player's points. A score written by hand stays as it was. */
function lowerScore(match: BasketUnderWay, kind: BasketKind): BasketUnderWay {
  const down = Math.min(
    pointsOfKind(kind),
    match.raisedUs,
    match.scoreUs - basketPointsOf(match),
  );
  return down <= 0
    ? match
    : { ...match, scoreUs: match.scoreUs - down, raisedUs: match.raisedUs - down };
}

/** On the playing screen (part N3): points of a team, not the player's. */
export function basketTeamPoints(
  match: BasketUnderWay,
  side: "us" | "them",
  value: number,
): BasketUnderWay {
  return addTeamPoint(match, side, value, COURT_SCORE_MAX);
}

/** On the playing screen: a tap of the player's, whose points are all for
 * «Us», whatever the team had. */
export function basketPlayTap(
  match: BasketUnderWay,
  kind: BasketKind,
  nowMs: number,
): BasketUnderWay {
  return withOwnPoints(
    match,
    basketTap(match, kind, nowMs),
    pointsOfKind(kind),
    COURT_SCORE_MAX,
  );
}

/** On the playing screen: the last points, tap or whistle taken back. */
export function basketPlayUndo(match: BasketUnderWay): BasketUnderWay {
  const back = undoWhistle(match, match.quarters);
  if (back !== null) {
    return { ...match, quarters: back.periods, marks: back.marks };
  }
  return undoScore(match, basketPointsOf, basketUndoLast);
}

/** On the playing screen: the whistle, the score of each quarter kept. */
export function basketPlayWhistle(
  match: BasketUnderWay,
  nowMs: number,
): BasketUnderWay {
  const next = basketWhistle(match, nowMs);
  return basketPhaseOf(match).kind === "pause" ? markScore(next) : next;
}

/** The score written at the end, a whole number: «Us» from the player's
 * points to the most a team scores, «Them» from 0. Written by hand, no tap
 * takes it back any more. */
export function basketSetScore(
  match: BasketUnderWay,
  side: "us" | "them",
  value: number,
): BasketUnderWay {
  if (!Number.isFinite(value)) {
    return match;
  }
  const least = side === "us" ? basketPointsOf(match) : 0;
  const next = Math.min(Math.max(Math.round(value), least), COURT_SCORE_MAX);
  if (side === "us") {
    return next === match.scoreUs && match.raisedUs === 0
      ? match
      : { ...match, scoreUs: next, raisedUs: 0 };
  }
  return next === match.scoreThem ? match : { ...match, scoreThem: next };
}

export type BasketResult = "won" | "lost" | "tied";

export function basketResultOf(match: BasketUnderWay): BasketResult {
  return match.scoreUs > match.scoreThem
    ? "won"
    : match.scoreUs < match.scoreThem
      ? "lost"
      : "tied";
}

/**
 * The quarter and the minute a timed tap is shown with, «Q2 3'»: counted
 * from its quarter's whistle, the first minute is 1 (amateur quarters are
 * of any length, so the minutes of the quarters before are not added).
 * Null for a tap without a time, or outside every quarter.
 */
export function basketMinuteOf(
  match: BasketUnderWay,
  atMs: number | null,
): { quarter: number; minute: number } | null {
  if (atMs === null) {
    return null;
  }
  const index = match.quarters.findIndex(
    (quarter) =>
      atMs >= quarter.fromMs && (quarter.toMs === null || atMs <= quarter.toMs),
  );
  if (index === -1) {
    return null;
  }
  return {
    quarter: index + 1,
    minute: Math.floor((atMs - match.quarters[index].fromMs) / 60_000) + 1,
  };
}

/**
 * What PUT /me/court-matches/{key} takes, for the run that began at
 * `runStartMs` (its first fix) and ended at `runEndMs` (its last). Each
 * quarter is cut to the run and to the longest a period may last; a tap
 * outside what is left of its quarter goes without its time, as one added
 * at the end. The quarters are in seconds since the run began; the taps in
 * seconds since their quarter's whistle.
 */
export function basketRequest(
  match: BasketUnderWay,
  runStartMs: number,
  runEndMs: number,
): CourtMatchRequest {
  const quarters = endBasket(match, runEndMs)
    .quarters.map((quarter, index): SentPeriod => {
      const from = Math.min(Math.max(quarter.fromMs, runStartMs), runEndMs);
      const to = Math.min(
        quarter.toMs ?? runEndMs,
        runEndMs,
        from + RULES.maxPeriodS * 1000,
      );
      return { fromMs: from, toMs: to, index, cutMs: from - quarter.fromMs };
    })
    .filter((quarter) => quarter.toMs > quarter.fromMs)
    .slice(0, RULES.maxPeriods);
  const events = match.events.slice(0, MATCH_EVENTS_MAX).map((event) => {
    // No minute that a late first fix would make wrong (TASK-700).
    const place = placeOfTap(event.atMs, quarters, false);
    if (place === null) {
      return { kind: event.kind, period: null, second: null };
    }
    return {
      kind: event.kind,
      period: place.period,
      second: round3(place.secondMs / 1000),
    };
  });
  return {
    team: match.setup.team,
    opponent: match.setup.opponent,
    position: match.setup.position,
    score_us: Math.min(Math.max(match.scoreUs, basketPointsOf(match)), COURT_SCORE_MAX),
    score_them: Math.min(match.scoreThem, COURT_SCORE_MAX),
    periods: quarters.map((quarter) => ({
      from_s: round3((quarter.fromMs - runStartMs) / 1000),
      to_s: round3((quarter.toMs - runStartMs) / 1000),
    })),
    events,
    // Only with one: the court and its heat map go together (part J2).
    ...courtRequestPart("basketball", match),
  };
}

function round3(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}
