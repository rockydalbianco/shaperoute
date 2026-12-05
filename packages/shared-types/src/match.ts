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

/** Where the corners of a match's pitch come from (part B5a): OpenStreetMap
 * (GET /pitches) or two taps on the corners (part B5c). */
export const PITCH_SOURCES = ["osm", "taps"] as const;
export type PitchSource = (typeof PITCH_SOURCES)[number];

/** The sides a pitch of football or five-a-side can have, in metres: a
 * futsal court is 25–42 m by 16–25, a pitch of eleven up to 120 by 90. */
export const PITCH_SIDE_MIN_M = 15;
export const PITCH_SIDE_MAX_M = 130;
/** How far from a right angle a corner may be, in degrees. */
export const PITCH_ANGLE_SLACK_DEG = 10;

/** A corner, as (lat, lon). */
export type PitchCorner = [lat: number, lon: number];

/** The pitch of a match (part B5a): the rectangle the heat map of the
 * track is drawn on. Four corners around it, sides within the limits,
 * corners right angles. */
export interface MatchPitch {
  corners: [PitchCorner, PitchCorner, PitchCorner, PitchCorner];
  source: PitchSource;
}

/** The heat map of a match (part B5d): the seconds in each of these zones
 * of its pitch, row by row from the top as the app draws it (the long side
 * across), worked out at the end of the match from the fixes and their
 * times, within the halves. The activity page gets the track short and
 * without its times: it draws this, the map the end of the match showed.
 * No zone holds more than a long match. fixtures/match-heat.json. */
export const MATCH_HEAT_COLUMNS = 12;
export const MATCH_HEAT_ROWS = 8;
export const MATCH_HEAT_ZONE_MAX_S = 10800;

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
  /** Part B5a; none, or null, for a match without its pitch. */
  pitch?: MatchPitch | null;
  /** Part B5d: MATCH_HEAT_COLUMNS × MATCH_HEAT_ROWS whole seconds, only
   * with a pitch (422 without one); none, or null, for no heat map. */
  heat?: number[] | null;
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
  pitch: MatchPitch | null;
  /** Part B5d; null for a match without its heat map. */
  heat: number[] | null;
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
  /** A match indoors (part B6a): no track, its metres estimated from the
   * steps; only to an app that reads one (X-MuW-Reads `indoor`). Always
   * answered since B6a; missing from an API of before. */
  indoor?: boolean;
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

/** GET /pitches?lat=&lon= (part B5a): the football pitches of
 * OpenStreetMap (`leisure=pitch`, `sport=soccer` or `futsal`) this near the
 * point, in metres. Signed in only; 503 when OpenStreetMap does not answer. */
export const PITCH_NEAR_M = 400;
export const PITCH_SPORTS = ["soccer", "futsal"] as const;
export type PitchSport = (typeof PITCH_SPORTS)[number];

/** A pitch near the point: the rectangle that holds its outline. */
export interface Pitch {
  /** OpenStreetMap's: `way/123` or `relation/45`. */
  id: string;
  sport: PitchSport;
  /** Around the rectangle; the first side the long one. */
  corners: [PitchCorner, PitchCorner, PitchCorner, PitchCorner];
  length_m: number;
  width_m: number;
  /** From the point to the pitch; 0 inside it. */
  distance_m: number;
}

/** The answer of GET /pitches: fixtures/pitches.json. The nearest first. */
export interface Pitches {
  pitches: Pitch[];
}
