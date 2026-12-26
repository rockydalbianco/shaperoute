import {
  COURT_GAMES_MAX,
  COURT_RULES,
  type CourtFormat,
  type CourtMatchRequest,
  type CourtSet,
  MATCH_EVENTS_MAX,
  type MatchPitch,
} from "@shaperoute/shared-types";

import { courtRequestPart } from "./courtMap";
import { BEFORE_FIRST_FIX_MS, cleanName } from "./matchState";
import { setsWon } from "./setsWon";
import { placeOfTap, type SentPeriod } from "./tapTimes";

/**
 * A match of tennis or padel as it goes (TASK-552 part H2a, ADR-0436, part 0
 * choice 1 bis): what the player set before the first game (tennis singles
 * or doubles, the side of padel, the names), the sets with their games, the
 * four taps, and at the end the sets as written. The same for both sports:
 * padel is doubles with a side. As basketball (basketState.ts), whose file
 * is left as it is: times are the phone's clock, in milliseconds; the
 * request for the API (`tennisRequest`) turns them into seconds since the
 * run began, inside what court_matches.py takes.
 *
 * Points, as the user asked (2026-12-23, part N; before, one touch was one
 * game): «Us» or «Them» gives one point to that side, 15, 30, 40 and the
 * game; from 40 all two points in a row, with the advantage between them,
 * for tennis and padel alike; at 6-6 the tie-break, counted 1, 2, 3… to 7
 * with two ahead. The points stay on the phone: the API takes the games,
 * and a game stopped in the middle counts for nobody. A set closes on its
 * own at 6 with two games ahead, or at 7 (7-5, 7-6), and the next one
 * begins; the match ends with the recording; everything is
 * put right at the end with + / −. The sets are the periods: the first
 * begins at «Done» before the match, each other when the one before closes.
 *
 * Pure: tennisStore.ts keeps it in a file, the cards show it.
 */

export type TennisSport = "tennis" | "padel";
export type TennisKind = (typeof COURT_RULES)["tennis"]["kinds"][number];
export type PadelSide = (typeof COURT_RULES)["padel"]["positions"][number];
export type TennisSide = "us" | "them";

export const TENNIS_SPORTS: readonly TennisSport[] = ["tennis", "padel"];
export const TENNIS_KINDS: readonly TennisKind[] = COURT_RULES.tennis.kinds;
export const TENNIS_FORMATS: readonly CourtFormat[] = COURT_RULES.tennis.formats;
export const PADEL_SIDES: readonly PadelSide[] = COURT_RULES.padel.positions;

/** A set closes at this many games with two ahead… */
export const SET_GAMES = 6;
/** …or at this many in any case (7-5, 7-6 after the tie-break). */
export const SET_GAMES_MOST = 7;

/** A game is won at this many points (0, 15, 30, 40, game)… */
const GAME_POINTS = 4;
/** …the tie-break at this many, both with two ahead. */
const TIE_BREAK_POINTS = 7;

export function isTennisSport(value: unknown): value is TennisSport {
  return value === "tennis" || value === "padel";
}

/** Before the match: each may stay empty («Done» with nothing chosen).
 * `format` is of tennis alone, `side` of padel alone. */
export type TennisSetup = {
  format: CourtFormat | null;
  side: PadelSide | null;
  team: string | null;
  opponent: string | null;
};

/** A set: its games, and while it is played or after, from when to when;
 * `fromMs` null for one added at the end, `toMs` null while it is on. */
export type LiveSet = {
  fromMs: number | null;
  toMs: number | null;
  us: number;
  them: number;
};

/** A tap: when, or null for one added at the end with + / −. */
export type TennisEvent = { kind: TennisKind; atMs: number | null };

/** The points of the game on, counted one by one (0, 1, 2, 3 are 0, 15, 30
 * and 40); past 40 all they go on, and two ahead win. */
export type TennisPoints = { us: number; them: number };

/** What «Undo» takes back, the last first: a point, a game (with the set it
 * closed, if it did, and the points there were before it) or a tap. */
export type TennisStep =
  | { kind: "point"; side: TennisSide }
  | { kind: "game"; side: TennisSide; closed: boolean; points?: TennisPoints }
  | { kind: "tap" };

export type TennisUnderWay = {
  sport: TennisSport;
  /** When the sheet opened, at the start of the recording. */
  startedMs: number;
  /** The time of the recording's first fix, kept as it comes (TASK-700):
   * the match is that recording's even when the GPS took more than
   * BEFORE_FIRST_FIX_MS after the sheet (a sports hall). Absent in a match
   * kept before, and before the first fix. */
  firstFixMs?: number;
  /** False until «Done» on the sheet before the match. */
  set: boolean;
  setup: TennisSetup;
  sets: LiveSet[];
  events: TennisEvent[];
  /** The points of the game on; absent at 0-0, and in a match kept by an
   * app that counted games alone. */
  points?: TennisPoints;
  /** The live points, games and taps, for «Undo»; emptied by a change at the end. */
  steps: TennisStep[];
  /** When its recording stopped, for its end; null while it goes on. */
  endedMs: number | null;
  /** Whether the end of the recording closed the set that was on: «Keep
   * running» opens it again. */
  closedAtEnd: boolean;
  /** The court it was played on (part J2), found at the end: absent
   * before it was asked, null when none was found (two taps then). Never
   * for padel. */
  court?: MatchPitch | null;
  /** The seconds in each zone of its heat map (part J2, courtMap.ts),
   * worked out at the end; absent or null without a court. */
  heat?: number[] | null;
};

/** Where the match is: before «Done», in a set, or over after the last set
 * the sport has. */
export type TennisPhase =
  { kind: "before" } | { kind: "set"; number: number } | { kind: "over" };

const NO_SETUP: TennisSetup = { format: null, side: null, team: null, opponent: null };

export function maxSetsOf(sport: TennisSport): number {
  return COURT_RULES[sport].maxSets;
}

export function newTennis(sport: TennisSport, nowMs: number): TennisUnderWay {
  return {
    sport,
    startedMs: nowMs,
    set: false,
    setup: NO_SETUP,
    sets: [],
    events: [],
    steps: [],
    endedMs: null,
    closedAtEnd: false,
  };
}

/**
 * Whether `match` is the one of the recording whose fixes go from `firstMs`
 * to `lastMs` (null both before the first fix, at `nowMs`): one of a
 * recording discarded before, or of another day, is not.
 */
export function tennisBelongsToRun(
  match: TennisUnderWay,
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

/** The setup chosen at «Done»: names as the API keeps them, the format only
 * for tennis, the side only for padel; the first set begins now. */
export function withTennisSetup(
  match: TennisUnderWay,
  setup: TennisSetup,
  nowMs: number,
): TennisUnderWay {
  const format =
    match.sport === "tennis" &&
    setup.format !== null &&
    TENNIS_FORMATS.includes(setup.format)
      ? setup.format
      : null;
  const side =
    match.sport === "padel" && setup.side !== null && PADEL_SIDES.includes(setup.side)
      ? setup.side
      : null;
  const sets =
    match.sets.length > 0
      ? match.sets
      : [{ fromMs: Math.max(nowMs, match.startedMs), toMs: null, us: 0, them: 0 }];
  return {
    ...match,
    set: true,
    setup: {
      format,
      side,
      team: cleanName(setup.team),
      opponent: cleanName(setup.opponent),
    },
    sets,
  };
}

export function tennisPhaseOf(match: TennisUnderWay): TennisPhase {
  if (!match.set || match.sets.length === 0) {
    return { kind: "before" };
  }
  const open = match.sets.findIndex((one) => one.fromMs !== null && one.toMs === null);
  return open === -1 ? { kind: "over" } : { kind: "set", number: open + 1 };
}

/** Whether a set with these games is over: 6 with two ahead, or 7. */
export function setIsOver(us: number, them: number): boolean {
  const most = Math.max(us, them);
  return most >= SET_GAMES_MOST || (most >= SET_GAMES && Math.abs(us - them) >= 2);
}

/** The points of the game on, 0-0 at its beginning. */
export function tennisPointsOf(match: TennisUnderWay): TennisPoints {
  return match.points ?? { us: 0, them: 0 };
}

/** Whether the game on is the tie-break: 6-6 in the set. */
export function isTieBreak(match: TennisUnderWay): boolean {
  const phase = tennisPhaseOf(match);
  if (phase.kind !== "set") {
    return false;
  }
  const { us, them } = match.sets[phase.number - 1];
  return us === SET_GAMES && them === SET_GAMES;
}

/** How the points of a side are said: a number (0, 15, 30, 40, or the count
 * in the tie-break) or the advantage. */
export function tennisPointOf(
  match: TennisUnderWay,
  side: TennisSide,
): number | "advantage" {
  const points = tennisPointsOf(match);
  const mine = points[side];
  if (isTieBreak(match)) {
    return mine;
  }
  const other = points[side === "us" ? "them" : "us"];
  if (mine >= GAME_POINTS && mine > other) {
    return "advantage";
  }
  return [0, 15, 30][mine] ?? 40;
}

/** A point to `side` in the game on: the one that wins it gives the game
 * (`tennisGame`), which may close the set. Nothing outside a set. */
export function tennisPoint(
  match: TennisUnderWay,
  side: TennisSide,
  nowMs: number,
): TennisUnderWay {
  if (tennisPhaseOf(match).kind !== "set") {
    return match;
  }
  const before = tennisPointsOf(match);
  const points = { ...before, [side]: before[side] + 1 };
  const needed = isTieBreak(match) ? TIE_BREAK_POINTS : GAME_POINTS;
  const other = points[side === "us" ? "them" : "us"];
  if (points[side] >= needed && points[side] - other >= 2) {
    return tennisGame(match, side, nowMs);
  }
  return { ...match, points, steps: [...match.steps, { kind: "point", side }] };
}

/** `match` with these points, or with none at 0-0. */
function withPoints(match: TennisUnderWay, points?: TennisPoints): TennisUnderWay {
  const { points: before, ...rest } = match;
  void before;
  return points === undefined || points.us + points.them === 0
    ? rest
    : { ...rest, points };
}

/** A game to `side` in the set on, with its last point (`tennisPoint`): the
 * points begin again, and the set closes on its own when it is over, and
 * the next begins, up to the sets the sport has. Nothing outside a set. */
export function tennisGame(
  match: TennisUnderWay,
  side: TennisSide,
  nowMs: number,
): TennisUnderWay {
  const phase = tennisPhaseOf(match);
  if (phase.kind !== "set") {
    return match;
  }
  const index = phase.number - 1;
  const current = match.sets[index];
  const us = current.us + (side === "us" ? 1 : 0);
  const them = current.them + (side === "them" ? 1 : 0);
  const closed = setIsOver(us, them);
  const at = Math.max(nowMs, current.fromMs ?? nowMs);
  const sets = match.sets.map((one, i) =>
    i === index ? { ...one, us, them, toMs: closed ? at : null } : one,
  );
  if (closed && sets.length < maxSetsOf(match.sport)) {
    sets.push({ fromMs: at, toMs: null, us: 0, them: 0 });
  }
  const step: TennisStep = { kind: "game", side, closed };
  if (match.points !== undefined) {
    step.points = match.points;
  }
  return withPoints({ ...match, sets, steps: [...match.steps, step] });
}

/** At the end of the recording: the set on ends with it, and the match
 * remembers it did. */
export function endTennis(match: TennisUnderWay, nowMs: number): TennisUnderWay {
  const on = match.sets.some((one) => one.fromMs !== null && one.toMs === null);
  return {
    ...match,
    sets: match.sets.map((one) =>
      one.fromMs !== null && one.toMs === null
        ? { ...one, toMs: Math.max(nowMs, one.fromMs) }
        : one,
    ),
    endedMs: nowMs,
    closedAtEnd: on,
  };
}

/** Back from the end with «Keep running»: the set the end closed goes on. */
export function resumeTennis(match: TennisUnderWay): TennisUnderWay {
  const last = lastIndexWhere(match.sets, (one) => one.fromMs !== null);
  const sets =
    match.closedAtEnd && last !== -1
      ? match.sets.map((one, index) => (index === last ? { ...one, toMs: null } : one))
      : match.sets;
  return { ...match, sets, endedMs: null, closedAtEnd: false };
}

export function tennisCountOf(match: TennisUnderWay, kind: TennisKind): number {
  return match.events.filter((event) => event.kind === kind).length;
}

/** Whether one more tap fits: no more than the API takes in a match. */
export function tennisCanAdd(match: TennisUnderWay): boolean {
  return match.events.length < MATCH_EVENTS_MAX;
}

/** A tap during the match: timed inside a set, untimed before or after. */
export function tennisTap(
  match: TennisUnderWay,
  kind: TennisKind,
  nowMs: number,
): TennisUnderWay {
  if (!tennisCanAdd(match)) {
    return match;
  }
  const timed = tennisPhaseOf(match).kind === "set";
  return {
    ...match,
    events: [...match.events, { kind, atMs: timed ? nowMs : null }],
    steps: [...match.steps, { kind: "tap" }],
  };
}

/** Takes the last point, game or tap away (one by mistake): a point that
 * won a game opens it again at the points before; a game that closed a set
 * opens the set again, and the set begun after it goes. */
export function tennisUndoLast(match: TennisUnderWay): TennisUnderWay {
  const step = match.steps[match.steps.length - 1];
  if (step === undefined) {
    return match;
  }
  const steps = match.steps.slice(0, -1);
  if (step.kind === "tap") {
    const index = lastIndexWhere(match.events, (event) => event.atMs !== null);
    const last = index === -1 ? match.events.length - 1 : index;
    return { ...match, steps, events: match.events.filter((_, i) => i !== last) };
  }
  if (step.kind === "point") {
    const points = tennisPointsOf(match);
    return withPoints(
      { ...match, steps },
      { ...points, [step.side]: Math.max(0, points[step.side] - 1) },
    );
  }
  let sets = match.sets;
  let index = tennisPhaseOf(match).kind === "set" ? openIndex(sets) : sets.length - 1;
  if (step.closed) {
    // The set begun after the closing game goes, if it is still empty.
    const next = sets[index];
    if (
      index > 0 &&
      next !== undefined &&
      next.toMs === null &&
      next.us + next.them === 0
    ) {
      sets = sets.slice(0, index);
      index -= 1;
    }
    sets = sets.map((one, i) => (i === index ? { ...one, toMs: null } : one));
  }
  const back = sets[index];
  if (back === undefined) {
    return { ...match, steps };
  }
  sets = sets.map((one, i) =>
    i === index
      ? {
          ...one,
          us: Math.max(0, one.us - (step.side === "us" ? 1 : 0)),
          them: Math.max(0, one.them - (step.side === "them" ? 1 : 0)),
        }
      : one,
  );
  return withPoints({ ...match, sets, steps }, step.points);
}

function openIndex(sets: readonly LiveSet[]): number {
  return sets.findIndex((one) => one.fromMs !== null && one.toMs === null);
}

/** The summary's + / − on the games of set `index` (the row after the last
 * adds a set, up to the sport's). Written by hand: «Undo» has nothing left
 * to take back, and the game left in the middle goes. */
export function tennisChangeGames(
  match: TennisUnderWay,
  index: number,
  side: TennisSide,
  delta: 1 | -1,
): TennisUnderWay {
  const max = maxSetsOf(match.sport);
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index > match.sets.length ||
    index >= max
  ) {
    return match;
  }
  const sets =
    index === match.sets.length
      ? [...match.sets, { fromMs: null, toMs: null, us: 0, them: 0 }]
      : match.sets;
  const one = sets[index];
  const value = Math.min(Math.max(one[side] + delta, 0), COURT_GAMES_MAX);
  if (value === one[side]) {
    return match;
  }
  return withPoints({
    ...match,
    sets: sets.map((set, i) => (i === index ? { ...set, [side]: value } : set)),
    steps: [],
  });
}

/** The summary's + / − on a tap: + adds one without a time; − takes one
 * away, one without a time first, else the last of its kind. */
export function tennisChangeCount(
  match: TennisUnderWay,
  kind: TennisKind,
  delta: 1 | -1,
): TennisUnderWay {
  if (delta === 1) {
    return tennisCanAdd(match)
      ? { ...match, events: [...match.events, { kind, atMs: null }], steps: [] }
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
    : { ...match, events: match.events.filter((_, i) => i !== index), steps: [] };
}

/** The sets that count: those with at least one game. */
export function playedSets(match: TennisUnderWay): LiveSet[] {
  return match.sets.filter((one) => one.us + one.them > 0);
}

/** Sets won and lost: only a finished set counts (setsWon.ts), one
 * stopped in the middle is shown as it is and counts for neither side. */
export function tennisScoreOf(match: TennisUnderWay): { us: number; them: number } {
  return setsWon(playedSets(match));
}

export type TennisResult = "won" | "lost" | "tied";

export function tennisResultOf(match: TennisUnderWay): TennisResult {
  const { us, them } = tennisScoreOf(match);
  return us > them ? "won" : us < them ? "lost" : "tied";
}

/** The sets as a line, «6-4 3-6 7-6». */
export function setsLine(sets: readonly CourtSet[]): string {
  return sets.map((one) => `${one.us}-${one.them}`).join(" ");
}

/**
 * The set and the minute a timed tap is shown with: counted from the set's
 * beginning, the first minute is 1. Null for a tap without a time, or
 * outside every set.
 */
export function tennisMinuteOf(
  match: TennisUnderWay,
  atMs: number | null,
): { set: number; minute: number } | null {
  if (atMs === null) {
    return null;
  }
  const index = match.sets.findIndex(
    (one) =>
      one.fromMs !== null &&
      atMs >= one.fromMs &&
      (one.toMs === null || atMs <= one.toMs),
  );
  if (index === -1) {
    return null;
  }
  const from = match.sets[index].fromMs ?? atMs;
  return { set: index + 1, minute: Math.floor((atMs - from) / 60_000) + 1 };
}

/**
 * What PUT /me/court-matches/{key} takes, for the run that began at
 * `runStartMs` (its first fix) and ended at `runEndMs` (its last). Only the
 * sets with a game go, up to the sport's; the score is the sets won and
 * lost. Each played set with a time is a period, cut to the run and to the
 * longest a period may last; a tap outside what is left of its set goes
 * without its time, as one added at the end.
 */
export function tennisRequest(
  match: TennisUnderWay,
  runStartMs: number,
  runEndMs: number,
): CourtMatchRequest {
  const rules = COURT_RULES[match.sport];
  const played = playedSets(endTennis(match, runEndMs)).slice(0, rules.maxSets);
  const periods: SentPeriod[] = [];
  let index = 0;
  for (const one of played) {
    if (one.fromMs === null) {
      continue;
    }
    const from = Math.min(Math.max(one.fromMs, runStartMs), runEndMs);
    const to = Math.min(one.toMs ?? runEndMs, runEndMs, from + rules.maxPeriodS * 1000);
    const before = periods[periods.length - 1];
    if (to > from && (before === undefined || from >= before.toMs)) {
      periods.push({ fromMs: from, toMs: to, index, cutMs: from - one.fromMs });
    }
    index += 1;
  }
  const kept = periods.slice(0, rules.maxPeriods);
  const events = match.events.slice(0, MATCH_EVENTS_MAX).map((event) => {
    // No minute that a late first fix would make wrong (TASK-700).
    const place = placeOfTap(event.atMs, kept, false);
    if (place === null) {
      return { kind: event.kind, period: null, second: null };
    }
    return {
      kind: event.kind,
      period: place.period,
      second: round3(place.secondMs / 1000),
    };
  });
  const sets = played.map((one) => ({
    us: Math.min(one.us, COURT_GAMES_MAX),
    them: Math.min(one.them, COURT_GAMES_MAX),
  }));
  const score = setsWon(sets);
  return {
    format: match.sport === "tennis" ? match.setup.format : null,
    team: match.setup.team,
    opponent: match.setup.opponent,
    position: match.sport === "padel" ? match.setup.side : null,
    score_us: score.us,
    score_them: score.them,
    periods: kept.map((period) => ({
      from_s: round3((period.fromMs - runStartMs) / 1000),
      to_s: round3((period.toMs - runStartMs) / 1000),
    })),
    events,
    sets: sets.length > 0 ? sets : null,
    // Only with one, and never for padel: the court and its heat map go
    // together (part J2).
    ...courtRequestPart(match.sport, match),
  };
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

function round3(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}
