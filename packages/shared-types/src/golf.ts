/**
 * A round of golf (TASK-552 part C1, ADR-0436, part 0 choices 8 and 9;
 * docs/API.md «Golf round»): the scorecard of a run of golf, kept by the
 * API's golf_rounds.py. It has its own endpoints, /me/golf-rounds, apart
 * from the matches': an app of before never asks for one.
 *
 * Imported by its path (`@shaperoute/shared-types/src/golf`), not from the
 * package's index.
 */

/** The holes a round has. */
export const GOLF_HOLE_COUNTS = [9, 18] as const;
export type GolfHoleCount = (typeof GOLF_HOLE_COUNTS)[number];

export const GOLF_HOLES_MAX = 18;
export const GOLF_PAR_MIN = 3;
export const GOLF_PAR_MAX = 6;
/** The strokes one hole takes at most: past them the ball is picked up. */
export const GOLF_STROKES_MAX = 20;
export const GOLF_COURSE_NAME_MAX = 80;
/** A course of OpenStreetMap: `way/123` or `relation/45`. */
export const GOLF_OSM_ID_PATTERN = /^(way|relation)\/[0-9]{1,15}$/;

/** One hole played, as the player marked it. */
export interface GolfHole {
  /** 1 to GOLF_HOLES_MAX; each once in a round. */
  number: number;
  par: number;
  strokes: number;
  /** Some of the strokes: never more than them. */
  putts: number;
  /** Par 4 and 5 only; null when not marked, always on a par 3. */
  fairway_hit: boolean | null;
}

/**
 * PUT /me/golf-rounds/{key}, for a saved run of golf:
 * fixtures/golf-round-request.json. 201 the first time, then 200 with this
 * in place of what was. 404 for a run that is not there, not the owner's or
 * of another sport; 422 for a hole twice, more holes than the round, putts
 * past the strokes, a fairway on a par 3, a course name past
 * GOLF_COURSE_NAME_MAX.
 */
export interface GolfRoundRequest {
  holes_count: GolfHoleCount;
  /** On one line: a line break, a tab or another control character is
   * 422. Spaces around it are dropped. */
  course_name?: string | null;
  course_osm?: string | null;
  /** The holes played, at most holes_count; a round of nine may be the
   * back nine. */
  holes: GolfHole[];
}

/** A hole as saved: green in regulation worked out by the API (strokes −
 * putts ≤ par − 2), never tapped. */
export interface GolfHoleSaved extends GolfHole {
  green_in_regulation: boolean;
}

/** What the holes played add up to. */
export interface GolfScore {
  holes_played: number;
  /** Every hole of the round played. */
  finished: boolean;
  strokes: number;
  /** Of the holes played. */
  par: number;
  /** strokes − par: below 0 under par. */
  to_par: number;
  putts: number;
  fairways_hit: number;
  /** The par 4 and 5 whose fairway was marked, hit or not. */
  fairways: number;
  greens_in_regulation: number;
  birdies_or_better: number;
  pars: number;
  bogeys: number;
  double_bogeys_or_worse: number;
}

/** The round as saved, from PUT and GET /me/golf-rounds/{key}
 * (fixtures/golf-round.json); the holes in the order of their numbers. */
export interface GolfRound {
  /** The key of its run. */
  id: string;
  holes_count: GolfHoleCount;
  course_name: string | null;
  course_osm: string | null;
  holes: GolfHoleSaved[];
  score: GolfScore;
  updated_at: string;
}

/** A round of the list: the run's numbers always, the round's null for a
 * run saved without one. */
export interface GolfRoundRow {
  id: string;
  started_at: string;
  distance_m: number;
  duration_s: number;
  /** A run without a track; only to an app that reads one. */
  indoor: boolean;
  holes_count: GolfHoleCount | null;
  course_name: string | null;
  score: GolfScore | null;
}

/**
 * The answer of GET /me/golf-rounds?from=&to= (the latest first, as GET
 * /me/matches): fixtures/golf-round-list.json. The best round and the
 * average to par are of the rounds finished alone, of 18 holes when one was
 * finished, else of 9; null without a round finished.
 */
export interface GolfRoundList {
  from: string;
  to: string;
  rounds: GolfRoundRow[];
  totals: {
    /** Every run of golf in the days, with its round or not. */
    rounds: number;
    holes_played: number;
    birdies_or_better: number;
    pars: number;
    bogeys: number;
    distance_m: number;
  };
  bests: {
    holes_count: GolfHoleCount | null;
    /** The fewest strokes over par; the earlier on a tie. */
    best: { id: string; strokes: number; to_par: number } | null;
    /** Rounded to a tenth. */
    average_to_par: number | null;
  };
}

/** Green in regulation: on the green with two putts for par to come. */
export function inRegulation(
  hole: Pick<GolfHole, "par" | "strokes" | "putts">,
): boolean {
  return hole.strokes - hole.putts <= hole.par - 2;
}

/** GET /golf-courses?lat=&lon= (TASK-552 part C2): the courses of
 * OpenStreetMap within GOLF_COURSES_NEAR_M of the point, the nearest
 * first, GOLF_COURSES_MAX at most. Signed in only; 429 past
 * GOLF_COURSES_LOOKS_PER_MINUTE an account; 503 `map_data_unavailable`
 * when OpenStreetMap does not answer (the par is then set by hand). The
 * API rounds the point to about 100 m and keeps it nowhere. */
export const GOLF_COURSES_NEAR_M = 1000;
export const GOLF_COURSES_MAX = 5;
export const GOLF_COURSES_LOOKS_PER_MINUTE = 10;

/** Three points of a green, each [lat, lon]: where the hole's last stretch
 * goes in, the middle, where it goes out. */
export interface GolfGreen {
  front: [number, number];
  middle: [number, number];
  back: [number, number];
}

/** A hole of a course: those with a number from 1 to GOLF_HOLES_MAX and a
 * par alone, by number. */
export interface GolfCourseHole {
  number: number;
  par: number;
  /** Null where OpenStreetMap has no green for the hole: no distance. */
  green: GolfGreen | null;
}

export interface GolfCourse {
  /** OpenStreetMap's: `way/123` or `relation/45`, as GolfRound.course_osm. */
  id: string;
  name: string | null;
  /** From the point to the course; 0 inside it. */
  distance_m: number;
  holes: GolfCourseHole[];
}

/** The answer of GET /golf-courses: fixtures/golf-courses.json. */
export interface GolfCourses {
  courses: GolfCourse[];
}
