import { DEFAULT_RUNNER, paceOf } from "../gym/runPace";
import type { ActivityKind } from "./intensity";
import type { ReadinessWord, Readiness } from "./readinessScore";

/**
 * The session of the day (TASK-603 part C1, ADR-0470): under the word of
 * «Ready today?», what to do today in the sports the user did in the last
 * 28 days, run, bike and gym, and on the easy days some stretching or yoga
 * that MuW already has. Fixed rules on the phone, no AI and no network: the
 * same data always give the same session.
 *
 * - The word of the day decides, but an easy session asked by the score
 *   (`easyOnly`: still learning, back after a pause, too little easy time
 *   in the week, Seiler 2010) turns «Train» into «Go easy».
 * - Run, from the runner's pace over 10 km of a plan (TASK-452), the paces
 *   of `runPace.ts`: «Train» is 6 × 400 m at the pace of its repeats, «Go
 *   easy» an easy run of 30 minutes (40 on a «Train» day made easy), «Rest»
 *   no run. Without a pace, the same session by feel.
 * - Bike (part C2), in watts on the rider's FTP, Coggan's zones: «Train»
 *   2 × 20 minutes at sweet spot (88–94%), 5 easy minutes between; «Go
 *   easy» 45 minutes in zone 2 (56–75%), 60 on a «Train» day made easy;
 *   «Rest» no ride. Without an FTP, the same session by feel.
 * - Gym: «Train» as the plan says, «Go easy» a set less for each exercise
 *   at last time's weight, «Rest» none (ACSM 2009: 48–72 hours to recover).
 * - Go easy: a stretching session after the sport of the last 3 days, or
 *   the whole body; Rest: a gentle yoga practice.
 */

/** The sports of the last days that count, as `intensity.ts` names them. */
export type SessionSport = Extract<ActivityKind, "run" | "ride" | "gym">;

/** At most this many sports a day, the most done first. */
export const MAX_SPORTS = 2;
/** The days whose sports count. */
export const SPORT_DAYS = 28;
/** The days the last sport is stretched after. */
export const STRETCH_AFTER_DAYS = 3;

/** «Train» at the run: repeats of this length, this many. */
export const REPEAT_M = 400;
export const REPEATS = 6;
/** «Go easy» at the run, in minutes; longer on a «Train» day made easy. */
export const EASY_RUN_MIN = 30;
export const EASY_RUN_TRAIN_MIN = 40;

/** «Train» on the bike: this many blocks at sweet spot, minutes each, with
 * easy minutes between. */
export const SWEET_SPOT_REPS = 2;
export const SWEET_SPOT_MIN = 20;
export const SWEET_SPOT_REST_MIN = 5;
/** Sweet spot and zone 2, as parts of the FTP (Coggan). */
export const SWEET_SPOT: Band = { low: 0.88, high: 0.94 };
export const ZONE_2: Band = { low: 0.56, high: 0.75 };
/** «Go easy» on the bike, in minutes; longer on a «Train» day made easy. */
export const EASY_RIDE_MIN = 45;
export const EASY_RIDE_TRAIN_MIN = 60;

/** A range of watts, or of parts of the FTP. */
export type Band = { low: number; high: number };

/** The gentle yoga practice of a rest day (`yoga/practices.ts`). */
export const REST_YOGA = "yoga_relax";

/** The stretching category after each sport (`stretch/categories.ts`). */
const STRETCH_AFTER: Readonly<Partial<Record<ActivityKind, string>>> = {
  run: "running_after",
  ride: "cycling_after",
  gym: "gym_after",
};
export const WHOLE_BODY = "fullBody";

export type SessionRow =
  | { kind: "run"; plan: "repeats"; reps: number; repM: number; paceS: number | null }
  | { kind: "run"; plan: "easy"; minutes: number; paceS: number | null }
  | {
      kind: "ride";
      plan: "sweetSpot";
      reps: number;
      minutes: number;
      restMin: number;
      watts: Band | null;
    }
  | { kind: "ride"; plan: "easy"; minutes: number; watts: Band | null }
  | { kind: "gym"; plan: "asPlanned" | "lighter" | "rest" }
  | { kind: "stretch"; category: string }
  | { kind: "yoga"; practice: string };

export type SessionInput = {
  readiness: Pick<Readiness, "word" | "easyOnly">;
  /** The sports of the last `SPORT_DAYS` days, the most done first. */
  sports: readonly ActivityKind[];
  /** The sport of the latest activity of the last `STRETCH_AFTER_DAYS`
   * days; null for none. */
  lastSport: ActivityKind | null;
  /** The runner's pace over 10 km, seconds a km; null when unknown. */
  pace10kS: number | null;
  /** The rider's FTP, in watts; null when unknown. */
  ftpW: number | null;
};

/** The word the session follows: «Train» made easy when the score asks. */
export function sessionWord(readiness: SessionInput["readiness"]): ReadinessWord {
  return readiness.word === "train" && readiness.easyOnly !== null
    ? "easy"
    : readiness.word;
}

function knownPace(pace10kS: number | null): number | null {
  return pace10kS !== null && Number.isFinite(pace10kS) && pace10kS > 0
    ? pace10kS
    : null;
}

function runRow(input: SessionInput, word: ReadinessWord): SessionRow | null {
  const pace = knownPace(input.pace10kS);
  const runner = pace === null ? null : { ...DEFAULT_RUNNER, pace_10k_s: pace };
  if (word === "rest") return null;
  if (word === "train") {
    return {
      kind: "run",
      plan: "repeats",
      reps: REPEATS,
      repM: REPEAT_M,
      paceS:
        runner === null ? null : paceOf({ kind: "intervals", rep_m: REPEAT_M }, runner),
    };
  }
  return {
    kind: "run",
    plan: "easy",
    minutes: input.readiness.word === "train" ? EASY_RUN_TRAIN_MIN : EASY_RUN_MIN,
    paceS: runner === null ? null : paceOf({ kind: "easy" }, runner),
  };
}

/** The watts of a band of the FTP, whole; null without an FTP. */
export function wattsOf(band: Band, ftpW: number | null): Band | null {
  if (ftpW === null || !Number.isFinite(ftpW) || ftpW <= 0) return null;
  return { low: Math.round(ftpW * band.low), high: Math.round(ftpW * band.high) };
}

function rideRow(input: SessionInput, word: ReadinessWord): SessionRow | null {
  if (word === "rest") return null;
  if (word === "train") {
    return {
      kind: "ride",
      plan: "sweetSpot",
      reps: SWEET_SPOT_REPS,
      minutes: SWEET_SPOT_MIN,
      restMin: SWEET_SPOT_REST_MIN,
      watts: wattsOf(SWEET_SPOT, input.ftpW),
    };
  }
  return {
    kind: "ride",
    plan: "easy",
    minutes: input.readiness.word === "train" ? EASY_RIDE_TRAIN_MIN : EASY_RIDE_MIN,
    watts: wattsOf(ZONE_2, input.ftpW),
  };
}

function gymRow(word: ReadinessWord): SessionRow {
  return {
    kind: "gym",
    plan: word === "train" ? "asPlanned" : word === "easy" ? "lighter" : "rest",
  };
}

/** The rows of today's session, in the order shown; none for a day with
 * nothing to suggest. */
export function sessionOfDay(input: SessionInput): SessionRow[] {
  const word = sessionWord(input.readiness);
  const rows: SessionRow[] = [];
  const sports = input.sports
    .filter(
      (sport, at, all): sport is SessionSport =>
        (sport === "run" || sport === "ride" || sport === "gym") &&
        all.indexOf(sport) === at,
    )
    .slice(0, MAX_SPORTS);
  for (const sport of sports) {
    const row =
      sport === "run"
        ? runRow(input, word)
        : sport === "ride"
          ? rideRow(input, word)
          : gymRow(word);
    if (row !== null) rows.push(row);
  }
  if (word === "easy") {
    const after = input.lastSport === null ? undefined : STRETCH_AFTER[input.lastSport];
    rows.push({ kind: "stretch", category: after ?? WHOLE_BODY });
  } else if (word === "rest") {
    rows.push({ kind: "yoga", practice: REST_YOGA });
  }
  return rows;
}

/** One activity as the session reads it: its sport and when it began. */
export type SportDone = { kind: ActivityKind; startedAt: Date };

const DAY_MS = 86_400_000;

/**
 * The sports of the last `SPORT_DAYS` days before `today`, the most done
 * first (the latest first among equals), and the sport of the latest
 * activity of the last `STRETCH_AFTER_DAYS` days.
 */
export function sportsOf(
  done: readonly SportDone[],
  today: Date,
): Pick<SessionInput, "sports" | "lastSport"> {
  const end = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  const counts = new Map<ActivityKind, { count: number; latest: number }>();
  let last: { kind: ActivityKind; at: number } | null = null;
  for (const one of done) {
    const at = one.startedAt.getTime();
    if (!Number.isFinite(at) || at >= end || at < end - SPORT_DAYS * DAY_MS) continue;
    const seen = counts.get(one.kind) ?? { count: 0, latest: at };
    counts.set(one.kind, { count: seen.count + 1, latest: Math.max(seen.latest, at) });
    if (at >= end - STRETCH_AFTER_DAYS * DAY_MS && (last === null || at > last.at)) {
      last = { kind: one.kind, at };
    }
  }
  const sports = [...counts.entries()]
    .sort((a, b) => b[1].count - a[1].count || b[1].latest - a[1].latest)
    .map(([kind]) => kind);
  return { sports, lastSport: last?.kind ?? null };
}
