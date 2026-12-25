import {
  MATCH_CARDS_MAX,
  MATCH_HALF_MAX_S,
  MATCH_HEAT_ZONE_MAX_S,
  MATCH_NAME_MAX,
  MATCH_POSITIONS,
  MATCH_SCORE_MAX,
  type MatchEventKind,
  type MatchFormat,
  type MatchPitch,
  type MatchPosition,
  type MatchRequest,
  type MatchSport,
} from "@shaperoute/shared-types";

import type { TrackFix } from "../navigation/trackRecorder";
import { frameOf, heatOf } from "./pitchMap";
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
 * A football or five-a-side match as it goes (TASK-552 part B3, ADR-0436):
 * what the player set before the whistle, the two halves, the taps, and at
 * the end the score. Times are the phone's clock, in milliseconds; the
 * request for the API (`matchRequest`) turns them into seconds since the
 * run began, inside the limits the API takes (matches.py), so that a match
 * is never refused for a clock a little off.
 *
 * Pure: matchStore.ts keeps it in a file, the cards show it.
 */

/** Before the whistle: each may stay empty («Done» with nothing chosen). */
export type MatchSetup = {
  /** Football only: «11-a-side» or «7-a-side». */
  format: MatchFormat | null;
  team: string | null;
  opponent: string | null;
  position: MatchPosition | null;
};

/** A half, from its whistle to its whistle; `toMs` null while it is on. */
export type LiveHalf = { fromMs: number; toMs: number | null };

/** A tap: when, or null for one added at the end with + / −. */
export type LiveEvent = {
  kind: MatchEventKind;
  atMs: number | null;
  /** What it raised «Us» by on the playing screen (part N2, liveScore.ts);
   * absent from anywhere else. */
  raised?: number;
};

export type MatchUnderWay = {
  sport: MatchSport;
  /** When the sheet opened, at the start of the recording. */
  startedMs: number;
  /** The time of the recording's first fix, kept as it comes (TASK-700):
   * the match is that recording's even when the GPS took more than
   * BEFORE_FIRST_FIX_MS after the sheet (a sports hall). Absent in a match
   * kept before, and before the first fix. */
  firstFixMs?: number;
  /** False until «Done» on the sheet before the whistle. */
  set: boolean;
  setup: MatchSetup;
  halves: LiveHalf[];
  events: LiveEvent[];
  scoreUs: number;
  scoreThem: number;
  /** When its recording stopped, for its end; null while it goes on. */
  endedMs: number | null;
  /** The pitch it was played on (part B5b), found at the end; absent in a
   * match kept before, or without one. */
  pitch?: MatchPitch | null;
  /** The seconds in each zone of the heat map on `pitch` (part B5e), as
   * the end showed it: kept with the match, for its activity page, whose
   * track has no times. Absent or null without a pitch. */
  heat?: number[] | null;
  /** The points «Us» went up on its own, to the player's goals and assists
   * (TASK-552 part B7): taken back with the tap that raised them. Absent
   * in a match kept before, which keeps its score as it was. */
  raisedUs?: number;
  /** Whether the end of the recording closed the half that was on (part
   * B7): «Keep running» opens it again. Absent in a match kept before. */
  closedAtEnd?: boolean;
  /** The goals of the two teams touched on the playing screen (part N2),
   * and the score at half-time: absent without it. */
  teamPoints?: LiveScore["teamPoints"];
  marks?: LiveScore["marks"];
};

export type MatchPhase = "before" | "first" | "break" | "second" | "over";

export const EVENT_KINDS: readonly MatchEventKind[] = [
  "goal",
  "assist",
  "yellow",
  "red",
];

const NO_SETUP: MatchSetup = {
  format: null,
  team: null,
  opponent: null,
  position: null,
};

export function newMatch(sport: MatchSport, nowMs: number): MatchUnderWay {
  return {
    sport,
    startedMs: nowMs,
    set: false,
    setup: NO_SETUP,
    halves: [],
    events: [],
    scoreUs: 0,
    scoreThem: 0,
    endedMs: null,
  };
}

/** The sheet may open a few minutes before the GPS gives the first fix. */
export const BEFORE_FIRST_FIX_MS = 5 * 60_000;

/**
 * Whether `match` is the one of the recording whose fixes go from
 * `firstMs` to `lastMs` (null both before the first fix, at `nowMs`): one
 * of a recording discarded before, or of another day, is not.
 */
export function belongsToRun(
  match: MatchUnderWay,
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

/** A name as the API keeps it: without the spaces around, at most 60
 * characters; null when nothing is left. */
export function cleanName(name: string | null): string | null {
  const trimmed = (name ?? "").trim().slice(0, MATCH_NAME_MAX).trim();
  return trimmed === "" ? null : trimmed;
}

/** The positions of the sport, in their order. */
export function positionsOf(sport: MatchSport): readonly MatchPosition[] {
  return MATCH_POSITIONS[sport];
}

/** The setup chosen, kept only where the sport allows it. */
export function withSetup(match: MatchUnderWay, setup: MatchSetup): MatchUnderWay {
  const position =
    setup.position !== null && positionsOf(match.sport).includes(setup.position)
      ? setup.position
      : null;
  return {
    ...match,
    set: true,
    setup: {
      format: match.sport === "football" ? setup.format : null,
      team: cleanName(setup.team),
      opponent: cleanName(setup.opponent),
      position,
    },
  };
}

export function phaseOf(match: MatchUnderWay): MatchPhase {
  const [first, second] = match.halves;
  if (first === undefined) {
    return "before";
  }
  if (first.toMs === null) {
    return "first";
  }
  if (second === undefined) {
    return "break";
  }
  return second.toMs === null ? "second" : "over";
}

/** The whistle: starts the next half, or ends the one on. Nothing after the
 * second half's end. */
export function whistle(match: MatchUnderWay, nowMs: number): MatchUnderWay {
  const phase = phaseOf(match);
  if (phase === "before" || phase === "break") {
    const from = Math.max(nowMs, lastEndMs(match));
    return { ...match, halves: [...match.halves, { fromMs: from, toMs: null }] };
  }
  if (phase === "first" || phase === "second") {
    return { ...match, halves: closeOpen(match.halves, nowMs) };
  }
  return match;
}

function lastEndMs(match: MatchUnderWay): number {
  const last = match.halves[match.halves.length - 1];
  return last?.toMs ?? 0;
}

function closeOpen(halves: LiveHalf[], nowMs: number): LiveHalf[] {
  return halves.map((half) =>
    half.toMs === null ? { ...half, toMs: Math.max(nowMs, half.fromMs) } : half,
  );
}

/** At the end of the recording: a half still on ends with it, and the
 * match remembers it did. */
export function endMatch(match: MatchUnderWay, nowMs: number): MatchUnderWay {
  const on = match.halves.some((half) => half.toMs === null);
  return {
    ...match,
    halves: closeOpen(match.halves, nowMs),
    endedMs: nowMs,
    closedAtEnd: on,
  };
}

/** Back from the end with «Keep running» (part B7): the half the end
 * closed goes on, and the minutes stopped count in it, as on the referee's
 * watch (the user's choice of 2026-12-05). A match kept before, which does
 * not say, goes on as it did. */
export function resumeMatch(match: MatchUnderWay): MatchUnderWay {
  const last = match.halves.length - 1;
  const halves =
    match.closedAtEnd === true && last >= 0
      ? match.halves.map((half, index) =>
          index === last ? { ...half, toMs: null } : half,
        )
      : match.halves;
  return { ...match, halves, endedMs: null, closedAtEnd: false };
}

/** A tap during the match: timed inside a half, untimed in the break or
 * before the whistle. Nothing past the most a match gives of a card. */
export function tap(
  match: MatchUnderWay,
  kind: MatchEventKind,
  nowMs: number,
): MatchUnderWay {
  if (!canAdd(match, kind)) {
    return match;
  }
  const phase = phaseOf(match);
  const timed = phase === "first" || phase === "second";
  const events = [...match.events, { kind, atMs: timed ? nowMs : null }];
  return raiseScore({ ...match, events });
}

/** Takes the last tap away (a tap by mistake), and the point it raised. */
export function undoLast(match: MatchUnderWay): MatchUnderWay {
  const last = match.events[match.events.length - 1];
  return last === undefined
    ? match
    : lowerScore({ ...match, events: match.events.slice(0, -1) }, last.kind);
}

export function countOf(match: MatchUnderWay, kind: MatchEventKind): number {
  return match.events.filter((event) => event.kind === kind).length;
}

/** Whether + adds one more: a card no further than a match gives. */
export function canAdd(match: MatchUnderWay, kind: MatchEventKind): boolean {
  if (kind === "yellow" || kind === "red") {
    return countOf(match, kind) < MATCH_CARDS_MAX[kind];
  }
  return countOf(match, "goal") + countOf(match, "assist") < MATCH_SCORE_MAX;
}

/** The summary's + / −: + adds one without a time; − takes one away, one
 * without a time first, else the last of its kind. */
export function changeCount(
  match: MatchUnderWay,
  kind: MatchEventKind,
  delta: 1 | -1,
): MatchUnderWay {
  if (delta === 1) {
    return canAdd(match, kind)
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

/** The team scored at least the player's goals and assists: what «Us»
 * goes up on its own is remembered, to take it back with its tap. */
function raiseScore(match: MatchUnderWay): MatchUnderWay {
  const scoreUs = Math.max(match.scoreUs, leastScore(match));
  if (scoreUs === match.scoreUs) {
    return match;
  }
  return {
    ...match,
    scoreUs,
    raisedUs: (match.raisedUs ?? 0) + scoreUs - match.scoreUs,
  };
}

/** A goal or an assist taken away (part B7): the point it raised on its
 * own goes too. A score written by hand stays as it was. */
function lowerScore(match: MatchUnderWay, kind: MatchEventKind): MatchUnderWay {
  const raised = match.raisedUs ?? 0;
  if ((kind !== "goal" && kind !== "assist") || raised === 0) {
    return match;
  }
  if (match.scoreUs <= leastScore(match)) {
    return match;
  }
  return { ...match, scoreUs: match.scoreUs - 1, raisedUs: raised - 1 };
}

/** On the playing screen (part N2): a goal of a team, not the player's. */
export function playTeamGoal(match: MatchUnderWay, side: "us" | "them"): MatchUnderWay {
  return addTeamPoint(match, side, 1, MATCH_SCORE_MAX);
}

/** On the playing screen: a tap of the player's, whose goal is one more for
 * «Us», whatever the team had. An assist raises it as in `tap`. */
export function playTap(
  match: MatchUnderWay,
  kind: MatchEventKind,
  nowMs: number,
): MatchUnderWay {
  const value = kind === "goal" ? 1 : 0;
  return withOwnPoints(match, tap(match, kind, nowMs), value, MATCH_SCORE_MAX);
}

/** On the playing screen: the last goal, tap or whistle taken back. */
export function playUndo(match: MatchUnderWay): MatchUnderWay {
  const back = undoWhistle(match, match.halves);
  if (back !== null) {
    return { ...match, halves: back.periods, marks: back.marks };
  }
  return undoScore(match, leastScore, undoLast);
}

/** On the playing screen: the whistle, the score of half-time kept. */
export function playWhistle(match: MatchUnderWay, nowMs: number): MatchUnderWay {
  const next = whistle(match, nowMs);
  return phaseOf(match) === "break" ? markScore(next) : next;
}

/** The least the team scored: one goal per goal or assist of the player. */
export function leastScore(match: MatchUnderWay): number {
  return countOf(match, "goal") + countOf(match, "assist");
}

/** The score at the end: «Us» never under the player's goals and assists. */
export function changeScore(
  match: MatchUnderWay,
  side: "us" | "them",
  delta: 1 | -1,
): MatchUnderWay {
  if (side === "us") {
    const next = match.scoreUs + delta;
    // Written by hand: no tap takes it back any more.
    return next < leastScore(match) || next > MATCH_SCORE_MAX
      ? match
      : { ...match, scoreUs: next, raisedUs: 0 };
  }
  const next = match.scoreThem + delta;
  return next < 0 || next > MATCH_SCORE_MAX ? match : { ...match, scoreThem: next };
}

export type Result = "won" | "lost" | "tied";

export function resultOf(match: MatchUnderWay): Result {
  return match.scoreUs > match.scoreThem
    ? "won"
    : match.scoreUs < match.scoreThem
      ? "lost"
      : "tied";
}

/**
 * The minute a timed tap is shown with, «23'»: counted from its half's
 * whistle, the first minute is 1; in the second half after as many minutes
 * as the first half lasted (amateur halves are of any length). Null for a
 * tap without a time.
 */
export function minuteOf(match: MatchUnderWay, event: LiveEvent): number | null {
  if (event.atMs === null) {
    return null;
  }
  const at = event.atMs;
  const index = match.halves.findIndex(
    (half) => at >= half.fromMs && (half.toMs === null || at <= half.toMs),
  );
  if (index === -1) {
    return null;
  }
  const half = match.halves[index];
  const inHalf = Math.floor((at - half.fromMs) / 60_000) + 1;
  if (index === 0) {
    return inHalf;
  }
  const first = match.halves[0];
  const firstMinutes = Math.floor(
    ((first.toMs ?? first.fromMs) - first.fromMs) / 60_000,
  );
  return firstMinutes + inHalf;
}

/** The match with the pitch found at its end (part B5b). */
export function withPitch(
  match: MatchUnderWay,
  pitch: MatchPitch | null,
): MatchUnderWay {
  return { ...match, pitch };
}

/** The seconds in each zone of the heat map of `fixes` on `pitch`, within
 * the halves: whole seconds, at most what the API takes in a zone. */
export function heatSeconds(
  pitch: MatchPitch,
  fixes: readonly TrackFix[],
  halves: readonly LiveHalf[],
): number[] {
  return heatOf(frameOf(pitch.corners), fixes, halves).cells.map((ms) =>
    Math.min(Math.round(ms / 1000), MATCH_HEAT_ZONE_MAX_S),
  );
}

/** The match with the heat map of `fixes` on its pitch (part B5e), worked
 * out again when its pitch or its halves changed; the same match when
 * nothing did, so that keeping it does not write the file again. */
export function withHeat(
  match: MatchUnderWay,
  fixes: readonly TrackFix[],
): MatchUnderWay {
  if (!match.pitch) {
    return match.heat ? { ...match, heat: null } : match;
  }
  const heat = heatSeconds(match.pitch, fixes, match.halves);
  const kept = match.heat;
  if (kept && kept.length === heat.length && kept.every((s, i) => s === heat[i])) {
    return match;
  }
  return { ...match, heat };
}

/**
 * What PUT /me/matches/{key} takes, for the run that began at `runStartMs`
 * (its first fix) and ended at `runEndMs` (its last). Each half is cut to
 * the run and to an hour; a tap outside what is left of its half goes
 * without its time, as one added at the end. The halves are in seconds
 * since the run began; the taps in seconds since their half's whistle.
 */
export function matchRequest(
  match: MatchUnderWay,
  runStartMs: number,
  runEndMs: number,
): MatchRequest {
  const halves = endMatch(match, runEndMs)
    .halves.map((half, index): SentPeriod => {
      const from = Math.min(Math.max(half.fromMs, runStartMs), runEndMs);
      const to = Math.min(
        half.toMs ?? runEndMs,
        runEndMs,
        from + MATCH_HALF_MAX_S * 1000,
      );
      return { fromMs: from, toMs: to, index, cutMs: from - half.fromMs };
    })
    .filter((half) => half.toMs > half.fromMs);
  const events = match.events.map((event) => {
    // The minute of the second half counts on from the first (TASK-700).
    const place = placeOfTap(event.atMs, halves, true);
    if (place === null) {
      return { kind: event.kind, half: null, second: null };
    }
    return {
      kind: event.kind,
      half: place.period as 1 | 2,
      second: round3(place.secondMs / 1000),
    };
  });
  return {
    format: match.setup.format,
    team: match.setup.team,
    opponent: match.setup.opponent,
    position: match.setup.position,
    score_us: Math.max(match.scoreUs, leastScore(match)),
    score_them: match.scoreThem,
    halves: halves.map((half) => ({
      from_s: round3((half.fromMs - runStartMs) / 1000),
      to_s: round3((half.toMs - runStartMs) / 1000),
    })),
    events,
    // Only with one: a match without its pitch sends what it sent before.
    // The heat map goes with its pitch, never alone (part B5e).
    ...(match.pitch
      ? { pitch: match.pitch, ...(match.heat ? { heat: match.heat } : {}) }
      : {}),
  };
}

function round3(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}
