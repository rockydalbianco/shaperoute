/**
 * «Ready today?» (TASK-603 part A, ADR-0470): the signals of the last weeks
 * in, a 0–100 score, a word and the two reasons that weigh most out.
 *
 * A pure function: the same signals give the same answer, no clock (the day
 * judged comes in as `today`), no network, no AI model. It starts from 100
 * and each signal takes points away; a signal that is missing (no watch, no
 * food diary, no answer to «How do you feel?») takes nothing away. Each
 * threshold says the study it comes from; docs/tasks/TASK-603.md has the
 * table. Reasons come out as keys: the texts belong to the card (part B).
 *
 * It is a suggestion, not medical advice: no rule alone reaches «rest»
 * (the biggest single loss is 30 points).
 */

// ── Thresholds, each with its study ─────────────────────────────────────

/** The score gives the word: from 70 «train», from 45 «easy», below «rest». */
export const TRAIN_FROM = 70;
export const EASY_FROM = 45;

/** A short night (Fullagar et al., Sports Med 2015; Milewski et al.,
 * J Pediatr Orthop 2014: under 8 hours, more injuries): a MuW sleep score
 * under this, or fewer minutes asleep than this. */
export const SLEEP_SCORE_LOW = 60;
export const SLEEP_MIN_LOW = 360;
/** Points lost at most for last night. */
export const SLEEP_MAX = 25;

/** The week's sleep (Mah et al., Sleep 2011: more sleep, better
 * performance): mean score of the last nights under this, with at least
 * this many nights known. */
export const SLEEP_WEEK_LOW = 65;
export const SLEEP_WEEK_MIN_NIGHTS = 3;
export const SLEEP_WEEK_MAX = 10;

/** Acute:chronic load (Gabbett, BJSM 2016), soft: criticised by
 * Impellizzeri et al. 2020, so it weighs little. The 7 days before today
 * over the weekly mean of the 28 days before today, from this chronic
 * weekly load (minutes × intensity factor). */
export const ACWR_HIGH = 1.5;
export const ACWR_FROM_WEEKLY_LOAD = 60;
export const ACWR_MAX = 20;

/** Hard days in a row up to yesterday (Foster, Med Sci Sports Exerc 1998,
 * monotony and strain; ACSM 2009: 48–72 h to recover a muscle worked
 * hard): from this many, this many points a day. */
export const HARD_DAYS_FROM = 2;
export const HARD_DAY_POINTS = 10;
export const HARD_DAYS_MAX = 30;

/** Easy share of the week's time (Seiler & Kjerland 2006; Seiler, IJSPP
 * 2010, about 80/20): below this, with at least this many sessions, the
 * session of the day is an easy one. Takes no points. */
export const EASY_SHARE = 0.75;
export const EASY_SHARE_MIN_SESSIONS = 3;

/** Energy (Mountjoy et al., BJSM 2018, IOC consensus on low energy
 * availability): every one of the last days logged in the diary at this
 * balance or lower (eaten minus spent, kcal). Only who uses the diary. */
export const ENERGY_DAYS = 3;
export const ENERGY_DEFICIT_KCAL = -500;
export const ENERGY_MAX = 15;

/** Resting heart rate (Buchheit, Front Physiol 2014): more than this many
 * beats over the mean of the last 14 days, known on this many of them. */
export const RESTING_HR_HIGH_BPM = 5;
export const RESTING_HR_MIN_DAYS = 7;
export const RESTING_HR_MAX = 15;

/** Heart rate variability (Kiviniemi et al., Eur J Appl Physiol 2007;
 * Plews et al., Sports Med 2013): more than one standard deviation under
 * the mean of the last 7 days, known on this many of them. */
export const HRV_MIN_DAYS = 5;
export const HRV_MAX = 20;

/** «How do you feel?», 1 (very tired) to 5 (great) (Saw et al., BJSM 2016:
 * how athletes feel tracks fatigue better than many objective measures). */
export const FEELING_POINTS: Readonly<Record<Feeling, number>> = {
  1: 15,
  2: 8,
  3: 0,
  4: 0,
  5: 0,
};

/** Away this long: the first session back is an easy one (Mujika &
 * Padilla, Sports Med 2000). */
export const COMEBACK_DAYS = 14;

/** Fewer days than this since the first activity: MuW is still learning
 * and suggests easy sessions only. */
export const LEARNING_DAYS = 7;

/** Load of a minute by intensity (session-RPE in spirit, Foster et al.
 * 2001, without asking the effort). */
export const INTENSITY_FACTOR: Readonly<Record<Intensity, number>> = {
  easy: 1,
  moderate: 2,
  hard: 3,
};

const DAY_MS = 86_400_000;

// ── Input ───────────────────────────────────────────────────────────────

export type Intensity = "easy" | "moderate" | "hard";

/** An activity of any sport, as the score reads it. The adapter (part B)
 * says how hard it was: pace against the easy pace, heart rate, sets. */
export type ReadinessActivity = {
  startedAt: Date;
  durationS: number;
  intensity: Intensity;
};

export type Feeling = 1 | 2 | 3 | 4 | 5;

export type ReadinessInput = {
  /** The day judged, local; only its calendar day counts. Activities of
   * this day or later are left out. */
  today: Date;
  /** The activities of the last 35 days or more, every sport. */
  activities: readonly ReadinessActivity[];
  /** Last night: MuW sleep score (TASK-467) and minutes asleep. */
  sleep?: { score?: number | null; asleepMin?: number | null } | null;
  /** The sleep scores of the nights before last night, up to 7. */
  sleepWeek?: readonly number[];
  /** The food diary's balance (eaten − spent, kcal) of the last full days,
   * newest first; only the days logged. */
  energyBalances?: readonly number[];
  /** This morning's resting heart rate and the last 14 days' (bpm). */
  restingHr?: { today: number; past: readonly number[] } | null;
  /** This morning's HRV and the last 7 days' (ms). */
  hrv?: { today: number; past: readonly number[] } | null;
  feeling?: Feeling | null;
};

// ── Output ──────────────────────────────────────────────────────────────

export type ReadinessWord = "train" | "easy" | "rest";

/** A signal that takes points away; the card turns it into a reason. */
export type ReasonKey =
  | "sleep"
  | "hrv"
  | "restingHr"
  | "load"
  | "hardDays"
  | "energy"
  | "feeling"
  | "sleepWeek";

/** Why the session of the day is an easy one whatever the score. */
export type EasyOnlyKey = "learning" | "comeback" | "intensity";

export type Readiness = {
  score: number;
  word: ReadinessWord;
  /** The two signals that took most points, biggest first. */
  reasons: ReasonKey[];
  /** Every signal that took points, biggest first. */
  losses: { key: ReasonKey; points: number }[];
  /** Set when the session of the day must be easy. */
  easyOnly: EasyOnlyKey | null;
};

/** Order among equal losses: the clearest signals first. */
const REASON_ORDER: readonly ReasonKey[] = [
  "sleep",
  "hrv",
  "restingHr",
  "load",
  "hardDays",
  "energy",
  "feeling",
  "sleepWeek",
];

// ── Helpers ─────────────────────────────────────────────────────────────

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, one) => sum + one, 0) / values.length;
}

/** Whole calendar days from `moment`'s day to `today`'s day (1 =
 * yesterday), safe across daylight saving changes. */
export function daysBefore(today: Date, moment: Date): number {
  const a = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const b = new Date(moment.getFullYear(), moment.getMonth(), moment.getDate());
  return Math.round((a.getTime() - b.getTime()) / DAY_MS);
}

/** The activities before today, each with its day (1 = yesterday). */
function past(input: ReadinessInput): { day: number; one: ReadinessActivity }[] {
  return input.activities
    .map((one) => ({ day: daysBefore(input.today, one.startedAt), one }))
    .filter((entry) => entry.day >= 1);
}

function loadOf(one: ReadinessActivity): number {
  return (one.durationS / 60) * INTENSITY_FACTOR[one.intensity];
}

// ── The signals ─────────────────────────────────────────────────────────

export function sleepLoss(sleep: ReadinessInput["sleep"]): number {
  if (!sleep) return 0;
  let lost = 0;
  if (sleep.score != null && sleep.score < SLEEP_SCORE_LOW) {
    // 30 points under the threshold lose everything.
    lost = Math.max(lost, ((SLEEP_SCORE_LOW - sleep.score) * SLEEP_MAX) / 30);
  }
  if (sleep.asleepMin != null && sleep.asleepMin < SLEEP_MIN_LOW) {
    // Two hours short lose everything.
    lost = Math.max(lost, ((SLEEP_MIN_LOW - sleep.asleepMin) * SLEEP_MAX) / 120);
  }
  return Math.round(clamp(lost, 0, SLEEP_MAX));
}

export function sleepWeekLoss(scores: readonly number[] | undefined): number {
  if (!scores || scores.length < SLEEP_WEEK_MIN_NIGHTS) return 0;
  const average = mean(scores.slice(0, 7));
  if (average >= SLEEP_WEEK_LOW) return 0;
  return Math.round(clamp((SLEEP_WEEK_LOW - average) / 2, 0, SLEEP_WEEK_MAX));
}

/** The 7 days' load over the weekly mean of the 28 days, or null when the
 * chronic load is too small to compare. */
export function acwr(input: ReadinessInput): number | null {
  const entries = past(input);
  const acute = entries
    .filter((e) => e.day <= 7)
    .reduce((s, e) => s + loadOf(e.one), 0);
  const chronic =
    entries.filter((e) => e.day <= 28).reduce((s, e) => s + loadOf(e.one), 0) / 4;
  if (chronic < ACWR_FROM_WEEKLY_LOAD) return null;
  return acute / chronic;
}

export function loadLoss(ratio: number | null): number {
  if (ratio == null || ratio <= ACWR_HIGH) return 0;
  // 1.5 → 5, 2.1 or more → 20.
  return Math.round(clamp((ratio - 1.3) * 25, 0, ACWR_MAX));
}

/** Days in a row with a hard activity, ending yesterday. */
export function hardDaysInARow(input: ReadinessInput): number {
  const hard = new Set(
    past(input)
      .filter((e) => e.one.intensity === "hard")
      .map((e) => e.day),
  );
  let count = 0;
  while (hard.has(count + 1)) count += 1;
  return count;
}

export function hardDaysLoss(days: number): number {
  if (days < HARD_DAYS_FROM) return 0;
  return Math.min(HARD_DAYS_MAX, days * HARD_DAY_POINTS);
}

/** The easy share of the 7 days' time, or null with too few sessions. */
export function easyShare(input: ReadinessInput): number | null {
  const week = past(input).filter((e) => e.day <= 7);
  if (week.length < EASY_SHARE_MIN_SESSIONS) return null;
  const total = week.reduce((s, e) => s + e.one.durationS, 0);
  if (total <= 0) return null;
  const easy = week
    .filter((e) => e.one.intensity === "easy")
    .reduce((s, e) => s + e.one.durationS, 0);
  return easy / total;
}

export function energyLoss(balances: readonly number[] | undefined): number {
  if (!balances || balances.length < ENERGY_DAYS) return 0;
  const days = balances.slice(0, ENERGY_DAYS);
  if (!days.every((kcal) => kcal <= ENERGY_DEFICIT_KCAL)) return 0;
  // 900 kcal short a day → 9, 1500 or more → 15.
  return Math.round(clamp(-mean(days) / 100, 0, ENERGY_MAX));
}

export function restingHrLoss(hr: ReadinessInput["restingHr"]): number {
  if (!hr || hr.past.length < RESTING_HR_MIN_DAYS) return 0;
  const over = hr.today - mean(hr.past.slice(0, 14));
  if (over <= RESTING_HR_HIGH_BPM) return 0;
  // 6 bpm over → 7, 10 or more → 15.
  return Math.round(clamp(5 + (over - RESTING_HR_HIGH_BPM) * 2, 0, RESTING_HR_MAX));
}

export function hrvLoss(hrv: ReadinessInput["hrv"]): number {
  if (!hrv || hrv.past.length < HRV_MIN_DAYS) return 0;
  const week = hrv.past.slice(0, 7);
  const average = mean(week);
  const deviation = Math.sqrt(mean(week.map((v) => (v - average) ** 2)));
  if (deviation <= 0) return 0;
  const under = (average - hrv.today) / deviation;
  if (under <= 1) return 0;
  // 1.2 deviations under → 12, 2 or more → 20.
  return Math.round(clamp(under * 10, 0, HRV_MAX));
}

export function feelingLoss(feeling: Feeling | null | undefined): number {
  return feeling == null ? 0 : FEELING_POINTS[feeling];
}

/** Why the session must be easy, if it must: still learning, back after a
 * break, or a week with too little easy time. */
export function easyOnly(input: ReadinessInput): EasyOnlyKey | null {
  const entries = past(input);
  if (entries.length === 0) return "learning";
  const first = Math.max(...entries.map((e) => e.day));
  if (first < LEARNING_DAYS) return "learning";
  const last = Math.min(...entries.map((e) => e.day));
  if (last > COMEBACK_DAYS) return "comeback";
  const share = easyShare(input);
  if (share != null && share < EASY_SHARE) return "intensity";
  return null;
}

export function wordOf(score: number): ReadinessWord {
  if (score >= TRAIN_FROM) return "train";
  if (score >= EASY_FROM) return "easy";
  return "rest";
}

// ── The score ───────────────────────────────────────────────────────────

export function readiness(input: ReadinessInput): Readiness {
  const points: Record<ReasonKey, number> = {
    sleep: sleepLoss(input.sleep),
    hrv: hrvLoss(input.hrv),
    restingHr: restingHrLoss(input.restingHr),
    load: loadLoss(acwr(input)),
    hardDays: hardDaysLoss(hardDaysInARow(input)),
    energy: energyLoss(input.energyBalances),
    feeling: feelingLoss(input.feeling),
    sleepWeek: sleepWeekLoss(input.sleepWeek),
  };
  const losses = REASON_ORDER.filter((key) => points[key] > 0)
    .map((key) => ({ key, points: points[key] }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        REASON_ORDER.indexOf(a.key) - REASON_ORDER.indexOf(b.key),
    );
  const score = clamp(100 - losses.reduce((s, l) => s + l.points, 0), 0, 100);
  return {
    score,
    word: wordOf(score),
    reasons: losses.slice(0, 2).map((l) => l.key),
    losses,
    easyOnly: easyOnly(input),
  };
}
