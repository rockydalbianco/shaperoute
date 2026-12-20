import type { Activity } from "../api/activities";
import type { HealthWorkout } from "../health/energyReader";
import { energyReader } from "../health/energyModules";
import { loadSleepOn } from "../health/sleepChoice";
import { sleepReader } from "../health/sleepModules";
import type { SleepSample } from "../health/sleepNight";
import { lastNightOf, sleepHistoryFromMs } from "../health/sleepSamples";
import { listCovers } from "../nutrition/activityEnergy";
import { addDays, localDayOf } from "../nutrition/localDay";
import type { WeekRow } from "../nutrition/weekBalance";
import { type ActivityKind, intensityOf, kindOfApple, kindOfMuw } from "./intensity";
import { dayKey } from "./feelingStore";
import { READINESS_ON } from "./readinessOn";
import type { Feeling, ReadinessActivity, ReadinessInput } from "./readinessScore";
import type { SportDone } from "./sessionRules";

/**
 * What «Ready today?» reads (TASK-603 part B1, ADR-0470), turned into the
 * signals of `readinessScore.ts`. Everything stays on the phone.
 *
 * - The activities: Apple Health's workouts, which hold MuW's own (MuW
 *   writes each finished activity there) and other apps', so it works
 *   without an account; with an account, MuW's activities from the API
 *   too, and a Health workout that is one of them is then counted once
 *   (`sameSession`): by its sync id, or by its time, for the watch's runs,
 *   saved without one, and the workouts added «From Apple Health».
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

/** Two starts this close may be one session seen twice (TASK-603 B1b). */
export const SAME_START_MS = 5 * 60_000;
/** ...and the two must share this much of the shorter one. */
export const SAME_SHARE = 0.5;

/** A session's moments, absolute: the phone's zone plays no part. */
export type SessionSpan = { startMs: number; endMs: number; kind: ActivityKind };

/**
 * Whether two sessions are one seen twice: they began within
 * `SAME_START_MS`, they share at least `SAME_SHARE` of the shorter, and
 * their sports do not differ (a sport MuW cannot tell, «other», goes with
 * any). Two sessions of a day, back to back or hours apart, stay two.
 */
export function sameSession(a: SessionSpan, b: SessionSpan): boolean {
  if (a.kind !== "other" && b.kind !== "other" && a.kind !== b.kind) return false;
  if (Math.abs(a.startMs - b.startMs) > SAME_START_MS) return false;
  const shorter = Math.min(a.endMs - a.startMs, b.endMs - b.startMs);
  const shared = Math.min(a.endMs, b.endMs) - Math.max(a.startMs, b.startMs);
  return shorter > 0 && shared >= shorter * SAME_SHARE;
}

/** A MuW activity's span: its start and its moving time. */
function spanOfMuw(one: Activity): SessionSpan | null {
  const startMs = new Date(one.started_at).getTime();
  if (Number.isNaN(startMs) || !(one.duration_s > 0)) return null;
  return {
    startMs,
    endMs: startMs + one.duration_s * 1000,
    kind: kindOfMuw(one.activity),
  };
}

/**
 * Health's workouts that are not one of `muw`, as that one comes from the
 * API: by sync id, or by `sameSession`. Each activity takes one workout at
 * most, so a second session is never lost.
 */
function healthKept(
  workouts: readonly HealthWorkout[],
  muw: readonly Activity[],
): HealthWorkout[] {
  const spans = muw.map(spanOfMuw);
  const taken = new Set<number>();
  const isMuw = (one: HealthWorkout): boolean => {
    let at = muw.findIndex(
      (activity, i) => !taken.has(i) && activity.id === one.syncId,
    );
    if (at < 0) {
      const span: SessionSpan = {
        startMs: one.startMs,
        endMs: one.endMs,
        kind: kindOfApple(one.activityType),
      };
      at = spans.findIndex(
        (other, i) => !taken.has(i) && other !== null && sameSession(span, other),
      );
    }
    if (at < 0) return false;
    taken.add(at);
    return true;
  };
  return workouts.filter((one) => !isMuw(one));
}

/**
 * Health's workouts as the score reads them; one that is an activity of
 * `muw` is left out, as that comes from the API (`healthKept`).
 */
export function activitiesFromHealth(
  workouts: readonly HealthWorkout[],
  pace10kS: number | null | undefined,
  muw: readonly Activity[] = [],
): ReadinessActivity[] {
  return healthKept(workouts, muw)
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
  return (await readReadinessDay(today, sources, extras)).input;
}

/** What `readReadinessDay` reads: the signals, and the sport of each
 * activity for the session of the day (part C1). */
export type ReadinessDay = { input: ReadinessInput; sports: SportDone[] };

/**
 * The signals of `today`, as `readReadinessInput`, and the sport of each
 * activity read, Health's and MuW's, each session once: the session of the
 * day (`sessionRules.ts`) suggests the sports the user does. Read once for
 * both. The sports stay on this phone: nothing is sent.
 */
export async function readReadinessDay(
  today: Date,
  sources: ReadinessSources | null,
  extras: ReadinessExtras = {},
): Promise<ReadinessDay> {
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
  const muw = extras.muw ?? [];
  const activities = [
    ...activitiesFromHealth(workouts ?? [], extras.pace10kS, muw),
    ...activitiesFromMuw(muw, extras.pace10kS),
  ];
  const sports: SportDone[] = [
    ...healthKept(workouts ?? [], muw).map((one) => ({
      kind: kindOfApple(one.activityType),
      startedAt: new Date(one.startMs),
    })),
    ...muw
      .filter((one) => one.duration_s > 0)
      .map((one) => ({
        kind: kindOfMuw(one.activity),
        startedAt: new Date(one.started_at),
      })),
  ].filter((one) => Number.isFinite(one.startedAt.getTime()));
  return {
    input: {
      today,
      activities,
      ...(samples === null ? {} : sleepFrom(samples, today)),
      energyBalances: energyBalancesOf(extras.balanceRows ?? [], today),
      feeling: extras.feeling ?? null,
    },
    sports,
  };
}

/** What the activities' door holds, as far as the score needs it. */
export type MuwDoor = {
  status: "off" | "loading" | "ready" | "failed";
  list: readonly Activity[];
  more: boolean;
  loadingMore: boolean;
  problem: string | null;
};

/** MuW's activities for the score: the list, or null to go without; `wait`
 * holds the score back, `ask` asks the door for the next page. */
export type MuwForScore = {
  list: readonly Activity[] | null;
  wait: boolean;
  ask: boolean;
};

/**
 * MuW's activities as the score may read them (TASK-603 B1b): only a list
 * that reaches `ACTIVITY_DAYS` back, or the whole list, as the load of 28
 * days is wrong from a part of it. Until then the score waits and the next
 * page is asked for; if a page fails, the score goes without MuW's list,
 * on Health's workouts alone.
 */
export function muwForScore(door: MuwDoor, today: Date): MuwForScore {
  if (door.status === "loading") return { list: null, wait: true, ask: false };
  if (door.status !== "ready") return { list: null, wait: false, ask: false };
  const earliest = addDays(localDayOf(today), -ACTIVITY_DAYS);
  if (listCovers(door.list, door.more, earliest)) {
    return { list: door.list, wait: false, ask: false };
  }
  if (door.problem !== null) return { list: null, wait: false, ask: false };
  return { list: null, wait: true, ask: !door.loadingMore };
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
