import {
  type GymSessionRequest,
  POOL_LENGTHS_MAX,
  POOL_MAX_SPEED_M_S,
  type PoolSwimRequest,
  type RunActivity,
  STRETCH_HEALTH_ROUTINE,
  STRETCH_MINUTES_MAX,
  STRETCH_SESSION_MAX_S,
  type StretchSessionRequest,
} from "@shaperoute/shared-types";

import type { AccountOutcome } from "../api/accounts";
import { removeActivity } from "../api/activities";
import { saveGymSession } from "../api/gym";
import { savePoolSwimOnApi } from "../api/poolSwims";
import { saveStretchSession } from "../api/stretchSessions";
import type { HeartSummary } from "../health/heartSamples";
import { tracklessKey, tracklessSport } from "../health/tracklessWorkouts";
import type { RouteWorkout } from "../health/workoutRoutes";
import { isPoolLength } from "../pool/poolSwim";

/**
 * A workout of Apple Health with no route, added as an activity without a
 * track (TASK-672 part A, ADR-0489): whether it can be, what the API is
 * sent for it, and the sending. A workout at the gym, a yoga class and a
 * stretching session go as they are; a swim in a pool needs its metres and
 * the length of the pool (the user's choice 7 of 2026-12-23).
 *
 * Every one is sent as imported (`source: "file"`): it counts in the Feed,
 * in «My activities» and in the calendar, and in no game.
 */

/** The sports a workout with no route can be added as. */
export const TRACKLESS_SPORTS = ["gym", "yoga", "stretching", "swimming"] as const;
export type TracklessSport = (typeof TRACKLESS_SPORTS)[number];

/** No activity begins before this (the API's EARLIEST_RUN). */
const EARLIEST_MS = Date.UTC(2020, 0, 1);

/** What «From Apple Health» knows of a workout with no route. */
export type TracklessPick = {
  /** Health's own UUID of it. */
  healthId: string;
  /** HKWorkoutActivityType. */
  activityType: number;
  startMs: number;
  endMs: number;
  /** Its distance in metres; null for none. */
  metres: number | null;
  /** Whether MuW wrote it in Health itself: it is an activity already. */
  isMuw: boolean;
};

/** Why a workout with no route stays grey. */
export type TracklessReason =
  /** A sport MuW does not add without a track (dance, tennis…). */
  | "sport"
  /** MuW wrote it: it is there already. */
  | "muw"
  /** From before 2020, or not over yet. */
  | "date"
  /** A yoga class or a stretching session of more than four hours. */
  | "long"
  /** A swim Health has no metres of: its lengths cannot be counted. */
  | "metres"
  /** An id of Health that makes no key. */
  | "key";

/** What «From Apple Health» knows of `workout`, a row of its list. */
export function pickOf(workout: RouteWorkout): TracklessPick {
  return {
    healthId: workout.id,
    // Listed with the switch off: no sport of these.
    activityType: workout.activityType ?? -1,
    startMs: workout.startMs,
    endMs: workout.endMs,
    metres: workout.metres,
    // The list leaves out what MuW wrote itself.
    isMuw: false,
  };
}

function isTracklessSport(sport: RunActivity | null): sport is TracklessSport {
  return sport !== null && (TRACKLESS_SPORTS as readonly string[]).includes(sport);
}

/** The sport `pick` is added as when nothing is changed; null for none. */
export function pickSport(pick: TracklessPick): TracklessSport | null {
  const sport = tracklessSport(pick.activityType);
  return isTracklessSport(sport) ? sport : null;
}

function seconds(pick: TracklessPick): number {
  return Math.round((pick.endMs - pick.startMs) / 1000);
}

/** Why `pick` cannot be added as `sport` now; null when it can. */
export function tracklessReason(
  pick: TracklessPick,
  nowMs: number,
  sport: TracklessSport | null = pickSport(pick),
): TracklessReason | null {
  if (sport === null) {
    return "sport";
  }
  if (pick.isMuw) {
    return "muw";
  }
  if (tracklessKey(pick.healthId) === null) {
    return "key";
  }
  if (pick.startMs < EARLIEST_MS || pick.endMs > nowMs || seconds(pick) < 1) {
    return "date";
  }
  if (
    (sport === "yoga" || sport === "stretching") &&
    seconds(pick) > STRETCH_SESSION_MAX_S
  ) {
    return "long";
  }
  if (sport === "swimming" && !(pick.metres !== null && pick.metres > 0)) {
    return "metres";
  }
  return null;
}

/** The sports the form offers for `pick`: every one it could be added as
 * now, its own first. A swim only when Health has its metres. */
export function sportsFor(pick: TracklessPick, nowMs: number): TracklessSport[] {
  const own = pickSport(pick);
  const others = TRACKLESS_SPORTS.filter((sport) => sport !== own);
  return [...(own === null ? [] : [own]), ...others].filter(
    (sport) => tracklessReason(pick, nowMs, sport) === null,
  );
}

/** The lengths of a swim of `metres` in a pool of `poolLengthM`: whole, at
 * least one; null when the pool or the count is none the API takes. */
export function lengthsOf(metres: number, poolLengthM: number): number | null {
  if (!isPoolLength(poolLengthM) || !(metres > 0)) {
    return null;
  }
  const lengths = Math.max(1, Math.round(metres / poolLengthM));
  return lengths <= POOL_LENGTHS_MAX ? lengths : null;
}

/** What the user chose in the form. */
export type TracklessChoice = {
  sport: TracklessSport;
  /** The pool of a swim: Health's when it has one, else the one picked in
   * the form; null while none is. */
  poolLengthM: number | null;
  /** The heart rate read from Health; null for none. */
  heart: HeartSummary | null;
  /** «Show heart rate». Always sent, as the user left it. */
  showHeart: boolean;
};

/** What is sent, and where. */
export type TracklessRequest =
  | { kind: "gym"; body: GymSessionRequest }
  | { kind: "stretch"; body: StretchSessionRequest }
  | { kind: "pool"; body: PoolSwimRequest };

/** Why a choice makes no request: the pool is missing or out of 10–100 m,
 * or the swim would be faster than anyone (a wrong pool). */
export type TracklessProblem = "pool" | "speed";

export type TracklessBuilt =
  { ok: true; request: TracklessRequest } | { ok: false; problem: TracklessProblem };

/** The body for `pick` as `choice` says. The times are Health's, never
 * changed. */
export function tracklessRequest(
  pick: TracklessPick,
  choice: TracklessChoice,
): TracklessBuilt {
  const common = {
    started_at: new Date(pick.startMs).toISOString(),
    ended_at: new Date(pick.endMs).toISOString(),
    source: "file" as const,
    ...(choice.heart === null
      ? {}
      : { heart_avg_bpm: choice.heart.avgBpm, heart_max_bpm: choice.heart.maxBpm }),
    heart_shown: choice.showHeart,
  };
  if (choice.sport === "gym") {
    return { ok: true, request: { kind: "gym", body: common } };
  }
  if (choice.sport === "swimming") {
    const lengths =
      choice.poolLengthM === null
        ? null
        : lengthsOf(pick.metres ?? 0, choice.poolLengthM);
    if (choice.poolLengthM === null || lengths === null) {
      return { ok: false, problem: "pool" };
    }
    if (
      (lengths * choice.poolLengthM) / Math.max(1, seconds(pick)) >
      POOL_MAX_SPEED_M_S
    ) {
      return { ok: false, problem: "speed" };
    }
    return {
      ok: true,
      request: {
        kind: "pool",
        body: { ...common, pool_length_m: choice.poolLengthM, lengths },
      },
    };
  }
  return {
    ok: true,
    request: {
      kind: "stretch",
      body: {
        ...common,
        routine: STRETCH_HEALTH_ROUTINE,
        // The minutes of a routine stop at an hour; the time is in the dates.
        minutes: Math.min(
          STRETCH_MINUTES_MAX,
          Math.max(1, Math.round(seconds(pick) / 60)),
        ),
        exercises: 0,
        activity: choice.sport,
      },
    },
  };
}

type Options = { fetchFn?: typeof fetch };

/** What is told of a workout sent: that it went, and whether others see
 * its heart rate (absent for one sent without a heart rate). */
export type TracklessSaved = { id: string; heart_shown?: boolean };

/** Sends `request` under `key`: saved the first time, given back as it was
 * after. */
export async function saveTrackless(
  baseUrl: string,
  token: string,
  key: string,
  request: TracklessRequest,
  options: Options = {},
): Promise<AccountOutcome<TracklessSaved>> {
  if (request.kind === "gym") {
    return saveGymSession(baseUrl, token, key, request.body, options);
  }
  if (request.kind === "pool") {
    return savePoolSwimOnApi(baseUrl, token, key, request.body, options);
  }
  return saveStretchSession(baseUrl, token, key, request.body, options);
}

/**
 * Sends `request` under `key`, with «Show heart rate» as it was left (part
 * A2). The API gives a workout saved already back as it was: when a first
 * «Add» reached it and its answer was lost, a second one with the switch
 * turned the other way would change nothing. So an answer that shows the
 * heart rate otherwise than chosen has the workout taken away and sent
 * again. A workout of this list was never there before this form: nothing
 * else of it is lost.
 */
export async function saveTracklessAsChosen(
  baseUrl: string,
  token: string,
  key: string,
  request: TracklessRequest,
  options: Options = {},
): Promise<AccountOutcome<TracklessSaved>> {
  const first = await saveTrackless(baseUrl, token, key, request, options);
  if (
    first.kind !== "ok" ||
    request.body.heart_avg_bpm === undefined ||
    (first.value.heart_shown ?? true) === (request.body.heart_shown ?? true)
  ) {
    return first;
  }
  const gone = await removeActivity(baseUrl, token, key, options);
  if (gone.kind !== "ok") {
    return gone;
  }
  return saveTrackless(baseUrl, token, key, request, options);
}
