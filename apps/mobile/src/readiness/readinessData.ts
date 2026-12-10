import type { Activity } from "../api/activities";
import type { HealthWorkout } from "../health/energyReader";
import { energyReader } from "../health/energyModules";
import { loadSleepOn } from "../health/sleepChoice";
import { sleepReader } from "../health/sleepModules";
import type { SleepSample } from "../health/sleepNight";
import { lastNightOf, sleepHistoryFromMs } from "../health/sleepSamples";
import type { WeekRow } from "../nutrition/weekBalance";
import { intensityOf, kindOfApple, kindOfMuw } from "./intensity";
import { dayKey } from "./feelingStore";
import { READINESS_ON } from "./readinessOn";
import type { Feeling, ReadinessActivity, ReadinessInput } from "./readinessScore";

/**
 * What «Ready today?» reads (TASK-603 part B1, ADR-0470), turned into the
 * signals of `readinessScore.ts`. Everything stays on the phone.
 *
 * - The activities: Apple Health's workouts, which hold MuW's own (MuW
 *   writes each finished activity there) and other apps', so it works
 *   without an account; with an account, MuW's activities from the API
 *   too, and a Health workout MuW wrote is then counted once.
 * - The sleep: last night and the 7 before it, scored as TASK-467 does,
 *   only with the user's yes to reading the sleep (`sleepChoice.ts`).
 * - The food: the diary's balance of the last days (TASK-489), handed in by
 *   the page, which already has it.
 *
 * While `READINESS_ON` is off, `phoneSources` gives nothing and nothing is
 * read. A source that fails reads as missing: the score then leaves that
 * signal out.
 */

/** How far back the activities are read: the 28 days of the chronic load
 * and a week more. */
export const ACTIVITY_DAYS = 35;
/** Nights read before last night, for the week's sleep. */
export const SLEEP_WEEK_NIGHTS = 7;

const DAY_MS = 86_400_000;

/** Where the signals come from on this phone; a missing one is not read. */
export type ReadinessSources = {
  workouts?: (fromMs: number, toMs: number) => Promise<HealthWorkout[]>;
  sleep?: (fromMs: number, toMs: number) => Promise<SleepSample[]>;
};

/** What the page already holds and hands in. */
export type ReadinessExtras = {
  /** MuW's activities from the API, with an account; null without. */
  muw?: readonly Activity[] | null;
  /** Seconds a km over 10 km (TASK-452), when known. */
  pace10kS?: number | null;
  /** Rows of the diary's balance (weekBalance.ts), any days, any order. */
  balanceRows?: readonly WeekRow[];
  feeling?: Feeling | null;
};

/** Local midnight of `today`'s day. */
function midnightOf(today: Date): number {
  return new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
}

/** Noon of the day `back` days before `today`: a moment whose night is
 * that day's (`lastNightOf`). */
function noonBefore(today: Date, back: number): number {
  return new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - back,
    12,
  ).getTime();
}

/** Health's workouts as the score reads them; those MuW wrote for one of
 * `muwIds` are left out, as they come from the API. */
export function activitiesFromHealth(
  workouts: readonly HealthWorkout[],
  pace10kS: number | null | undefined,
  muwIds: ReadonlySet<string> = new Set(),
): ReadinessActivity[] {
  return workouts
    .filter((one) => one.syncId === null || !muwIds.has(one.syncId))
    .map((one) => {
      const durationS = Math.max(0, (one.endMs - one.startMs) / 1000);
      return {
        startedAt: new Date(one.startMs),
        durationS,
        intensity: intensityOf(
          {
            kind: kindOfApple(one.activityType),
            durationS,
            metres: one.metres,
            kcal: one.kcal,
          },
          pace10kS,
        ),
      };
    })
    .filter((one) => one.durationS > 0);
}

/** MuW's activities from the API as the score reads them. */
export function activitiesFromMuw(
  list: readonly Activity[],
  pace10kS: number | null | undefined,
): ReadinessActivity[] {
  const out: ReadinessActivity[] = [];
  for (const one of list) {
    const startedAt = new Date(one.started_at);
    if (Number.isNaN(startedAt.getTime()) || !(one.duration_s > 0)) continue;
    out.push({
      startedAt,
      durationS: one.duration_s,
      intensity: intensityOf(
        {
          kind: kindOfMuw(one.activity),
          durationS: one.duration_s,
          metres: one.distance_m > 0 ? one.distance_m : null,
          kcal: null,
        },
        pace10kS,
      ),
    });
  }
  return out;
}

/** Last night and the week's scores from the sleep samples. */
export function sleepFrom(
  samples: readonly SleepSample[],
  today: Date,
): Pick<ReadinessInput, "sleep" | "sleepWeek"> {
  const last = lastNightOf(samples, noonBefore(today, 0));
  const week: number[] = [];
  for (let back = 1; back <= SLEEP_WEEK_NIGHTS; back += 1) {
    const night = lastNightOf(samples, noonBefore(today, back));
    if (night !== null) week.push(night.score);
  }
  return {
    sleep: last === null ? null : { score: last.score, asleepMin: last.asleep_min },
    sleepWeek: week,
  };
}

/** The balances of the days before today with something in the diary,
 * newest first. */
export function energyBalancesOf(rows: readonly WeekRow[], today: Date): number[] {
  const todayKey = dayKey(today);
  return rows
    .filter((row) => row.day < todayKey && !row.soFar && row.balance !== null)
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))
    .map((row) => row.balance as number);
}

async function orNull<T>(read: (() => Promise<T>) | undefined): Promise<T | null> {
  if (read === undefined) return null;
  try {
    return await read();
  } catch {
    return null;
  }
}

/** The signals of `today` from `sources` and what the page hands in. */
export async function readReadinessInput(
  today: Date,
  sources: ReadinessSources | null,
  extras: ReadinessExtras = {},
): Promise<ReadinessInput> {
  const toMs = midnightOf(today);
  const fromMs = toMs - ACTIVITY_DAYS * DAY_MS;
  const workoutsRead = sources?.workouts;
  const sleepRead = sources?.sleep;
  const [workouts, samples] = await Promise.all([
    orNull(workoutsRead && (() => workoutsRead(fromMs, toMs))),
    orNull(
      sleepRead &&
        (() =>
          sleepRead(
            sleepHistoryFromMs(noonBefore(today, SLEEP_WEEK_NIGHTS)),
            today.getTime(),
          )),
    ),
  ]);
  const muw = extras.muw ?? null;
  const muwIds = new Set((muw ?? []).map((one) => one.id));
  const activities = [
    ...activitiesFromHealth(workouts ?? [], extras.pace10kS, muwIds),
    ...activitiesFromMuw(muw ?? [], extras.pace10kS),
  ];
  return {
    today,
    activities,
    ...(samples === null ? {} : sleepFrom(samples, today)),
    energyBalances: energyBalancesOf(extras.balanceRows ?? [], today),
    feeling: extras.feeling ?? null,
  };
}

/** This phone's sources: none while the section is off; the sleep only
 * with the user's yes to reading it. */
export function phoneSources(): ReadinessSources | null {
  if (!READINESS_ON) return null;
  const energy = energyReader();
  const sleep = loadSleepOn() ? sleepReader() : null;
  return {
    ...(energy === null
      ? {}
      : {
          workouts: async (fromMs: number, toMs: number) =>
            (await energy.available()) ? energy.workouts(fromMs, toMs) : [],
        }),
    ...(sleep === null
      ? {}
      : {
          sleep: async (fromMs: number, toMs: number) =>
            (await sleep.available()) ? sleep.samples(fromMs, toMs) : [],
        }),
  };
}
