import {
  GOLF_COURSE_NAME_MAX,
  GOLF_OSM_ID_PATTERN,
  GOLF_PAR_MAX,
  GOLF_PAR_MIN,
  GOLF_STROKES_MAX,
  type GolfHole,
  type GolfHoleCount,
  type GolfRoundRequest,
  type GolfScore,
  inRegulation,
} from "@shaperoute/shared-types/src/golf";

import { BEFORE_FIRST_FIX_MS } from "../match/matchState";

/**
 * A round of golf under way (TASK-552 part C3, ADR-0436): pure functions,
 * no clock and no file. One tap on the big button is a stroke; a putt is a
 * stroke and a putt; the fairway is marked hit or missed on a par 4 or 5
 * (left unmarked, it is not counted); «Undo» takes
 * back the last tap; + and − on the scorecard set a hole by hand. The par
 * comes from OpenStreetMap (api/golfCourses.ts), from the pars remembered
 * for the course (parMemory.ts), or is set by hand.
 *
 * What goes to the API (golfRequest) is what the API takes
 * (services/api/shaperoute_api/golf_rounds.py): the holes with a par and at
 * least a stroke, the putts never more than the strokes, no fairway on a
 * par 3. golfScore adds them up as the API's golf_score does.
 */

export type GolfHoleUnderWay = {
  number: number;
  /** null until known: from the map, remembered or set by hand. */
  par: number | null;
  strokes: number;
  putts: number;
  /** Par 4 and 5 only; null when not marked. */
  fairwayHit: boolean | null;
};

export type GolfTap =
  | { hole: number; kind: "stroke" | "putt" }
  /** The fairway marked, and what it was before: what «Undo» puts back. */
  | { hole: number; kind: "fairway"; was: boolean | null };

export type GolfUnderWay = {
  sport: "golf";
  startedMs: number;
  /** The time of the recording's first fix, kept as it comes (TASK-700):
   * the match is that recording's even when the GPS took more than
   * BEFORE_FIRST_FIX_MS after the sheet (a sports hall). Absent in a match
   * kept before, and before the first fix. */
  firstFixMs?: number;
  endedMs: number | null;
  holesCount: GolfHoleCount;
  course: { osm: string | null; name: string | null };
  /** The hole being played, 1 to holesCount. */
  current: number;
  holes: GolfHoleUnderWay[];
  /** The taps, the last one last: what «Undo» takes back. */
  taps: GolfTap[];
  /** The hole the player stopped on, counted by their hand though it looks
   * unfinished (`unfinishedHole`, part C11). */
  countedHole?: number;
};

const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high);

function isPar(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= GOLF_PAR_MIN &&
    value <= GOLF_PAR_MAX
  );
}

/** A course's name as the API takes it: one line, GOLF_COURSE_NAME_MAX at
 * most; null for none. */
export function cleanCourseName(name: string | null | undefined): string | null {
  if (typeof name !== "string") {
    return null;
  }
  const line = name.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").trim();
  return line === "" ? null : [...line].slice(0, GOLF_COURSE_NAME_MAX).join("").trim();
}

/** A new round of `holesCount` holes on `course`, its pars from `pars`
 * (hole number → par; a par out of bounds is none). */
export function newGolfRound(
  startedMs: number,
  holesCount: GolfHoleCount,
  course: { osm?: string | null; name?: string | null } = {},
  pars: Readonly<Record<number, number>> = {},
): GolfUnderWay {
  const osm =
    typeof course.osm === "string" && GOLF_OSM_ID_PATTERN.test(course.osm)
      ? course.osm
      : null;
  return {
    sport: "golf",
    startedMs,
    endedMs: null,
    holesCount,
    course: { osm, name: cleanCourseName(course.name) },
    current: 1,
    holes: Array.from({ length: holesCount }, (_, index) => {
      const par = pars[index + 1];
      return {
        number: index + 1,
        par: isPar(par) ? par : null,
        strokes: 0,
        putts: 0,
        fairwayHit: null,
      };
    }),
    taps: [],
  };
}

/** `round` on `course`, found after it started (part C11): every par set
 * stays, the others come from `pars`. With `nine` the round goes down to
 * nine holes, unless something is marked beyond them. */
export function withGolfCourse(
  round: GolfUnderWay,
  course: { osm: string; name: string | null },
  pars: Readonly<Record<number, number>>,
  nine = false,
): GolfUnderWay {
  if (round.course.osm !== null || !GOLF_OSM_ID_PATTERN.test(course.osm)) {
    return round;
  }
  const shorter =
    nine &&
    round.current <= 9 &&
    round.holes.every(
      (hole) => hole.number <= 9 || (hole.strokes === 0 && hole.par === null),
    );
  const holes = shorter ? round.holes.slice(0, 9) : round.holes;
  return {
    ...round,
    course: { osm: course.osm, name: cleanCourseName(course.name) },
    holesCount: shorter ? 9 : round.holesCount,
    holes: holes.map((hole) => {
      const par = pars[hole.number];
      return hole.par === null && isPar(par) ? { ...hole, par } : hole;
    }),
  };
}

function withHole(
  round: GolfUnderWay,
  number: number,
  change: (hole: GolfHoleUnderWay) => GolfHoleUnderWay,
): GolfUnderWay {
  return {
    ...round,
    holes: round.holes.map((hole) => (hole.number === number ? change(hole) : hole)),
  };
}

/** The hole being played. */
export function currentHole(round: GolfUnderWay): GolfHoleUnderWay {
  return round.holes[round.current - 1];
}

/** Moves to hole `number` (the next, the one before, or any). */
export function goToHole(round: GolfUnderWay, number: number): GolfUnderWay {
  return { ...round, current: clamp(Math.round(number), 1, round.holesCount) };
}

/** One stroke on the hole being played. */
export function golfStroke(round: GolfUnderWay): GolfUnderWay {
  const hole = currentHole(round);
  if (hole.strokes >= GOLF_STROKES_MAX) {
    return round;
  }
  return {
    ...withHole(round, hole.number, (one) => ({ ...one, strokes: one.strokes + 1 })),
    taps: [...round.taps, { hole: hole.number, kind: "stroke" }],
  };
}

/** One putt: a stroke and a putt. */
export function golfPutt(round: GolfUnderWay): GolfUnderWay {
  const hole = currentHole(round);
  if (hole.strokes >= GOLF_STROKES_MAX) {
    return round;
  }
  return {
    ...withHole(round, hole.number, (one) => ({
      ...one,
      strokes: one.strokes + 1,
      putts: one.putts + 1,
    })),
    taps: [...round.taps, { hole: hole.number, kind: "putt" }],
  };
}

/** The fairway of the hole being played, hit (true), missed (false) or not
 * marked (null): a par 4 or 5 only. Without `hit`, «Fairway hit» marks it
 * hit, and a second tap takes it back. */
export function golfFairway(round: GolfUnderWay, hit?: boolean | null): GolfUnderWay {
  const hole = currentHole(round);
  if (hole.par === GOLF_PAR_MIN) {
    return round;
  }
  const next = hit !== undefined ? hit : hole.fairwayHit === true ? null : true;
  if (next === hole.fairwayHit) {
    return round;
  }
  return {
    ...withHole(round, hole.number, (one) => ({ ...one, fairwayHit: next })),
    taps: [...round.taps, { hole: hole.number, kind: "fairway", was: hole.fairwayHit }],
  };
}

/** «Undo»: takes back the last tap, on whichever hole it was. */
export function golfUndo(round: GolfUnderWay): GolfUnderWay {
  const last = round.taps[round.taps.length - 1];
  if (last === undefined) {
    return round;
  }
  const taps = round.taps.slice(0, -1);
  const undone = withHole(round, last.hole, (one) => {
    if (last.kind === "fairway") {
      return { ...one, fairwayHit: last.was };
    }
    return {
      ...one,
      strokes: Math.max(0, one.strokes - 1),
      putts: last.kind === "putt" ? Math.max(0, one.putts - 1) : one.putts,
    };
  });
  return { ...undone, taps };
}

/** + or − on the scorecard: the strokes or the putts of hole `number`, by
 * hand. The putts stay within the strokes. Not an «Undo» tap. */
export function golfAdjust(
  round: GolfUnderWay,
  number: number,
  what: "strokes" | "putts",
  by: 1 | -1,
): GolfUnderWay {
  // Corrected by hand, the hole the player stopped on is a hole played.
  const from = number === unfinishedHole(round) ? countHole(round, number) : round;
  return withHole(from, number, (one) => {
    if (what === "strokes") {
      const strokes = clamp(one.strokes + by, 0, GOLF_STROKES_MAX);
      return { ...one, strokes, putts: Math.min(one.putts, strokes) };
    }
    return { ...one, putts: clamp(one.putts + by, 0, one.strokes) };
  });
}

/** The par of hole `number`, set by hand; a par 3 has no fairway. */
export function setGolfPar(
  round: GolfUnderWay,
  number: number,
  par: number,
): GolfUnderWay {
  if (!isPar(par)) {
    return round;
  }
  return withHole(round, number, (one) => ({
    ...one,
    par,
    fairwayHit: par === GOLF_PAR_MIN ? null : one.fairwayHit,
  }));
}

/** The round ended at `nowMs` (once). */
export function endGolf(round: GolfUnderWay, nowMs: number): GolfUnderWay {
  return round.endedMs === null ? { ...round, endedMs: nowMs } : round;
}

/**
 * The hole left half way when the round ended (part C11), or null: the one
 * of the last stroke, with fewer strokes than its par and no putt. Counted,
 * a drive before the rain would be three under par and a birdie's badge.
 * The player may count it all the same (`countHole`).
 */
export function unfinishedHole(round: GolfUnderWay): number | null {
  if (round.endedMs === null) {
    return null;
  }
  const strokes = round.taps.filter((tap) => tap.kind !== "fairway");
  const number = strokes[strokes.length - 1]?.hole ?? round.current;
  const hole = round.holes[number - 1];
  return hole !== undefined &&
    round.countedHole !== number &&
    hole.par !== null &&
    hole.strokes > 0 &&
    hole.strokes < hole.par &&
    hole.putts === 0
    ? number
    : null;
}

/** «Count this hole» on the one left half way. */
export function countHole(round: GolfUnderWay, number: number): GolfUnderWay {
  return { ...round, countedHole: number };
}

/** The holes with strokes and no par: they cannot be saved. */
export function holesWithoutPar(round: GolfUnderWay): number[] {
  return round.holes
    .filter((hole) => hole.par === null && hole.strokes > 0)
    .map((hole) => hole.number);
}

/** The holes played, as the API takes them: a par and a stroke at least,
 * and not the one left half way. */
export function playedHoles(round: GolfUnderWay): GolfHole[] {
  const unfinished = unfinishedHole(round);
  return round.holes
    .filter(
      (hole) => hole.par !== null && hole.strokes >= 1 && hole.number !== unfinished,
    )
    .map((hole) => ({
      number: hole.number,
      par: hole.par as number,
      strokes: hole.strokes,
      putts: Math.min(hole.putts, hole.strokes),
      fairway_hit: hole.par === GOLF_PAR_MIN ? null : hole.fairwayHit,
    }));
}

/** What the holes add up to, as the API's golf_score. */
export function golfScore(holesCount: number, holes: readonly GolfHole[]): GolfScore {
  const over = holes.map((hole) => hole.strokes - hole.par);
  const strokes = holes.reduce((sum, hole) => sum + hole.strokes, 0);
  const par = holes.reduce((sum, hole) => sum + hole.par, 0);
  const marked = holes.filter((hole) => hole.fairway_hit !== null);
  return {
    holes_played: holes.length,
    finished: holes.length === holesCount,
    strokes,
    par,
    to_par: strokes - par,
    putts: holes.reduce((sum, hole) => sum + hole.putts, 0),
    fairways_hit: marked.filter((hole) => hole.fairway_hit === true).length,
    fairways: marked.length,
    greens_in_regulation: holes.filter(inRegulation).length,
    birdies_or_better: over.filter((one) => one <= -1).length,
    pars: over.filter((one) => one === 0).length,
    bogeys: over.filter((one) => one === 1).length,
    double_bogeys_or_worse: over.filter((one) => one >= 2).length,
  };
}

/** The body of PUT /me/golf-rounds/{key}. */
export function golfRequest(round: GolfUnderWay): GolfRoundRequest {
  return {
    holes_count: round.holesCount,
    course_name: round.course.name,
    course_osm: round.course.osm,
    holes: playedHoles(round),
  };
}

/** The pars the player knows now (from the map or by hand): remembered for
 * the course (parMemory.ts). */
export function knownPars(round: GolfUnderWay): Record<number, number> {
  const pars: Record<number, number> = {};
  for (const hole of round.holes) {
    if (hole.par !== null) {
      pars[hole.number] = hole.par;
    }
  }
  return pars;
}

/** Whether there is anything of the player's in `round`: a stroke, or a
 * fairway marked. Such a round is never written over without asking. */
export function golfMarked(round: GolfUnderWay): boolean {
  return round.holes.some((hole) => hole.strokes > 0 || hole.fairwayHit !== null);
}

/** Whether `round` is that of the recording from `firstMs` to `lastMs` (as
 * basketBelongsToRun). */
export function golfBelongsToRun(
  round: GolfUnderWay,
  firstMs: number | null,
  lastMs: number | null,
  nowMs: number,
): boolean {
  if (firstMs === null || lastMs === null) {
    return round.endedMs === null && nowMs - round.startedMs <= BEFORE_FIRST_FIX_MS;
  }
  if (round.firstFixMs === firstMs) {
    return true;
  }
  return round.startedMs >= firstMs - BEFORE_FIRST_FIX_MS && round.startedMs <= lastMs;
}
