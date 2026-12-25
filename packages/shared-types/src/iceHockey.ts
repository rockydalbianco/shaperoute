/**
 * A match of ice hockey (TASK-692 part A, ADR-0505, docs/API.md «Ice
 * hockey»). It has endpoints of its own, and its run and its match are saved
 * together: PUT and GET /me/ice-hockey-matches/{key}. No track and no metres,
 * not even estimated: steps do not measure a skater, and the phone is on the
 * bench. Penalties carry a shirt number and lines a number of theirs: never
 * a name, never a nickname. Mirrors
 * services/api/shaperoute_api/ice_hockey_matches.py.
 */

export const ICE_HOCKEY_POSITIONS = ["goalie", "defender", "center", "winger"] as const;
export type IceHockeyPosition = (typeof ICE_HOCKEY_POSITIONS)[number];

/** The longest match the API takes, from the first face-off to the end. */
export const ICE_HOCKEY_MATCH_MAX_S = 6 * 60 * 60;
/** The goals of a team, and each of a player's own numbers. */
export const ICE_HOCKEY_SCORE_MAX = 99;
export const ICE_HOCKEY_COUNT_MAX = 200;
/** Three periods, then overtimes: a playoff match has as many as it takes. */
export const ICE_HOCKEY_PERIODS_MAX = 3;
export const ICE_HOCKEY_OVERTIMES_MAX = 5;
/** One period on the wall clock, its stops inside. */
export const ICE_HOCKEY_PERIOD_MAX_S = 5400;
export const ICE_HOCKEY_PENALTY_MINUTES = [2, 5, 10] as const;
export type IceHockeyPenaltyMinutes = (typeof ICE_HOCKEY_PENALTY_MINUTES)[number];
export const ICE_HOCKEY_PENALTIES_MAX = 100;
/** A shirt number, from 0. */
export const ICE_HOCKEY_SHIRT_MAX = 99;
/** How many lines of each kind a team prepares. */
export const ICE_HOCKEY_LINES = { forward: 4, defence: 3, goalie: 2 } as const;
export type IceHockeyLineKind = keyof typeof ICE_HOCKEY_LINES;
export const ICE_HOCKEY_SHIFTS_MAX = 500;

/** The goals of the two teams. */
export interface IceHockeyScore {
  us: number;
  them: number;
}

/** A period or an overtime: the three periods first. */
export interface IceHockeyPeriod {
  kind: "period" | "overtime";
  /** In seconds since the match began, the breaks in none; both null for one
   * written down at the end. */
  from_s: number | null;
  to_s: number | null;
  /** Its own goals; null when only the final score was kept. */
  score: IceHockeyScore | null;
  /** The effective time, for who stopped the clock at every whistle; null
   * for a match played without it. */
  effective_s: number | null;
}

/** The own numbers of who plays out of goal. */
export interface IceHockeySkater {
  goals: number;
  assists: number;
  shots: number;
  /** As the player left them at the end: `penalties` may say fewer. */
  penalty_minutes: number;
}

/** The own numbers of a goalie, in place of a skater's. */
export interface IceHockeyGoalie {
  saves: number;
  goals_against: number;
}

export interface IceHockeyPenalty {
  side: "us" | "them";
  minutes: IceHockeyPenaltyMinutes;
  /** The shirt number of who was sent off, never a name; null if not marked. */
  shirt: number | null;
  /** The player's own; only of `us`. */
  mine: boolean;
  /** The place in `periods`, from 1, and the seconds since it began; both
   * null for one added at the end. */
  period: number | null;
  second: number | null;
  /** Closed by a goal of the team with a player more; only of 2 minutes. */
  ended_early: boolean;
}

/** The shifts of one line, for who counts them from the bench: its kind and
 * its number, never who is in it. */
export interface IceHockeyLine {
  kind: IceHockeyLineKind;
  number: number;
  shifts: number;
  seconds: number;
}

/** What a match has besides its run. */
interface IceHockeyMatchKept {
  team: string | null;
  opponent: string | null;
  position: IceHockeyPosition | null;
  /** The final score; the goal of a won shootout is in it. */
  score: IceHockeyScore;
  periods: IceHockeyPeriod[];
  /** The penalty shots scored; never level. */
  shootout: IceHockeyScore | null;
  /** Null for a goalie, or when nothing was marked. */
  skater: IceHockeySkater | null;
  /** Only of a goalie. */
  goalie: IceHockeyGoalie | null;
  penalties: IceHockeyPenalty[];
  /** Empty when nobody counted the shifts. */
  lines: IceHockeyLine[];
}

/**
 * PUT /me/ice-hockey-matches/{key}: fixtures/ice-hockey-match-request.json.
 * 201 the first time; then 200, the run as it was and the match replaced.
 * 409 for the key of a run of another sport; 422 for periods that do not add
 * up to the score, a penalty outside its period, more goals and assists than
 * the team scored. The times, the final score and nothing else must be said:
 * a match is saved without its effective clock and its shifts.
 */
export interface IceHockeyMatchRequest extends Partial<
  Omit<IceHockeyMatchKept, "score">
> {
  started_at: string;
  ended_at: string;
  score: IceHockeyScore;
  /** From the watch, both or neither (HEART_BPM_MIN and HEART_BPM_MAX,
   * poolSwim.ts). */
  heart_avg_bpm?: number | null;
  heart_max_bpm?: number | null;
  /** «Show heart rate»: whether others see it; true when left out. */
  heart_shown?: boolean;
}

/** The match as saved: fixtures/ice-hockey-match.json. */
export interface IceHockeyMatch extends IceHockeyMatchKept {
  /** The key of its run. */
  id: string;
  started_at: string;
  /** From the first face-off to the end, the breaks inside. */
  duration_s: number;
  heart_avg_bpm: number | null;
  heart_max_bpm: number | null;
  /** Null without a heart rate. */
  heart_shown: boolean | null;
  updated_at: string;
}

/** A match of the list. */
export interface IceHockeyMatchRow {
  id: string;
  started_at: string;
  duration_s: number;
  team: string | null;
  opponent: string | null;
  position: IceHockeyPosition | null;
  score: IceHockeyScore;
  /** Whether it went to an overtime, and to the penalty shots. */
  overtime: boolean;
  shootout: boolean;
  skater: IceHockeySkater | null;
  goalie: IceHockeyGoalie | null;
}

/** GET /me/ice-hockey-matches?from=&to=: fixtures/ice-hockey-match-list.json.
 * The days are both counted, by UTC, MATCH_LIST_MAX_DAYS at most; the latest
 * match first. */
export interface IceHockeyMatchList {
  from: string;
  to: string;
  matches: IceHockeyMatchRow[];
  totals: {
    played: number;
    wins: number;
    draws: number;
    losses: number;
    skater: IceHockeySkater;
    goalie: IceHockeyGoalie;
  };
}
