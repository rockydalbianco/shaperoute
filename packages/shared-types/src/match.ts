/**
 * A football or five-a-side match (TASK-552 part B2, ADR-0436, docs/API.md
 * «Match»): what a match has besides its run, which is saved first as any
 * run with its track. Mirrors services/api/shaperoute_api/matches.py.
 */

/** The sports that have a match of this kind. */
export const MATCH_SPORTS = ["football", "futsal"] as const;
export type MatchSport = (typeof MATCH_SPORTS)[number];

/** Football only: «11-a-side» or «7-a-side». Five-a-side has none. */
export const MATCH_FORMATS = ["eleven", "seven"] as const;
export type MatchFormat = (typeof MATCH_FORMATS)[number];

/** The positions each sport lets choose before the whistle. */
export const MATCH_POSITIONS = {
  football: ["goalkeeper", "defender", "midfielder", "forward"],
  futsal: ["goalkeeper", "winger", "pivot", "universal"],
} as const satisfies Record<MatchSport, readonly string[]>;
export type MatchPosition = (typeof MATCH_POSITIONS)[MatchSport][number];

/** The taps: «Goal», «Assist», «Yellow card», «Red card». */
export const MATCH_EVENT_KINDS = ["goal", "assist", "yellow", "red"] as const;
export type MatchEventKind = (typeof MATCH_EVENT_KINDS)[number];

/** A team's name as written: 1 to 60 characters, spaces around left out. */
export const MATCH_NAME_MAX = 60;
export const MATCH_SCORE_MAX = 99;
/** A half lasts at most an hour, whistle to whistle. */
export const MATCH_HALF_MAX_S = 3600;
export const MATCH_EVENTS_MAX = 200;
/** Two yellows make the red; one red ends a player's match. */
export const MATCH_CARDS_MAX = { yellow: 2, red: 1 } as const;

/** A half, in seconds since the run began: the break is in neither. Its
 * end no more than two minutes after the track's last fix. */
export interface MatchHalf {
  from_s: number;
  to_s: number;
}

/** One tap, in seconds since its half's whistle; one added at the end, on
 * the summary's + / −, has neither its half nor its second. */
export interface MatchEvent {
  kind: MatchEventKind;
  half: 1 | 2 | null;
  second: number | null;
}

/**
 * PUT /me/matches/{key}, for a saved run of football or five-a-side with
 * its track: fixtures/match.json. 201 the first time, then 200 with this in
 * place of what was. 404 for a run that is not there or of another sport;
 * 422 for a format outside football, a position of another sport, an event
 * outside its half, more goals and assists than the team scored, or more
 * cards than a match gives.
 */
export interface MatchRequest {
  format?: MatchFormat | null;
  team?: string | null;
  opponent?: string | null;
  position?: MatchPosition | null;
  score_us: number;
  score_them: number;
  /** At most two, the second after the first. */
  halves?: MatchHalf[];
  events?: MatchEvent[];
}

/** The match as saved, from PUT and GET /me/matches/{key}. */
export interface Match {
  /** The key of its run. */
  id: string;
  activity: MatchSport;
  format: MatchFormat | null;
  team: string | null;
  opponent: string | null;
  position: MatchPosition | null;
  score_us: number;
  score_them: number;
  halves: MatchHalf[];
  events: MatchEvent[];
  updated_at: string;
}

/** GET /me/matches?sport=&from=&to= (part B4a): a season at most this
 * long, in days; longer, or «to» before «from», is 422. */
export const MATCH_LIST_MAX_DAYS = 400;

/** A match of the list: the run's numbers always, the match's null for a
 * run saved without one. */
export interface MatchRow {
  /** The key of its run. */
  id: string;
  started_at: string;
  distance_m: number;
  duration_s: number;
  format: MatchFormat | null;
  team: string | null;
  opponent: string | null;
  position: MatchPosition | null;
  score_us: number | null;
  score_them: number | null;
  /** The player's own, counted from the taps. */
  goals: number;
  assists: number;
}

export interface MatchTotals {
  /** Every run of the sport in the days, with its match or not. */
  played: number;
  /** Of the matches with their score. */
  wins: number;
  draws: number;
  losses: number;
  goals: number;
  assists: number;
  distance_m: number;
}

/** The match of a record, by its run's key, and what it reached. */
export interface MatchRecord {
  id: string;
  value: number;
}

/** The answer of GET /me/matches: fixtures/match-list.json. The days are
 * both counted, by UTC; the latest match first. */
export interface MatchList {
  activity: MatchSport;
  from: string;
  to: string;
  matches: MatchRow[];
  totals: MatchTotals;
  records: {
    /** The most goals in one match; null without a goal. */
    goals: MatchRecord | null;
    /** The most metres in one match; null without a match. */
    distance: MatchRecord | null;
  };
}
