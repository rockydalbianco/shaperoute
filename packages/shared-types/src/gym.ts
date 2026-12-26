/**
 * A workout at the gym (TASK-385, ADR-0327, docs/API.md «Gym»): a run saved
 * without a track, its sets in place of a line. Mirrors
 * services/api/shaperoute_api/gym_sessions.py; the catalog of the exercises
 * is fixtures/gym-exercises.json, the same as gym_catalog.py.
 */

/** The kinds of set (docs/sports/gym.md): reps and kg, reps of the body
 * (with a weight added, if any), seconds, or a block on a cardio machine. */
export const GYM_SET_KINDS = ["load", "bodyweight", "timed", "cardio"] as const;
export type GymSetKind = (typeof GYM_SET_KINDS)[number];

/** One set, or one block on a cardio machine. Only the fields of its kind:
 * `reps` and `load_kg` for a load (per hand for a dumbbell), `reps` and an
 * optional `load_kg` for a set of the body, `duration_s` for a timed one,
 * `duration_s` and what its machine shows for a cardio block. */
export interface GymSet {
  /** Its key in the catalog; absent for an exercise the runner named. */
  exercise?: string;
  /** What the runner called it, 1–40 characters; absent for one of the
   * catalog. */
  name?: string;
  kind: GymSetKind;
  reps?: number;
  load_kg?: number;
  duration_s?: number;
  distance_m?: number;
  speed_kmh?: number;
  incline_pct?: number;
  level?: number;
  floors?: number;
  /** When it was logged, in seconds since the workout began. */
  at_s: number;
  /** Logged during the workout; false for one added after it ended. */
  live: boolean;
  /** A warm-up set of a load (TASK-623 part B, ADR-0484): kept and shown,
   * but no record, volume, level or leaderboard counts it. Sent and
   * answered only when true; absent on every set of before. */
  warmup?: true;
}

/** A pause («Pause»), in seconds since the workout began: out of its time.
 * A rest between two sets is no pause. */
export interface GymPause {
  from_s: number;
  to_s: number;
}

/** The stretching at the end of a workout (TASK-466 part C, ADR-0378,
 * fixtures/gym-session-stretch.json): kept with the workout as a stretching
 * session keeps it (stretch-session.json). */
export interface GymStretch {
  /** The routine's key on the phone: "afterGym" today. */
  routine: string;
  /** The length it was chosen in, 1–STRETCH_MINUTES_MAX: 3, 5 or 10 today. */
  minutes: number;
  /** Its seconds without its pauses, 1–STRETCH_SESSION_MAX_S. */
  duration_s: number;
  /** How many of its exercises were done, «Skip» left out,
   * 0–STRETCH_EXERCISES_MAX. */
  exercises: number;
}

/** PUT /me/gym-sessions/{key}: fixtures/gym-session.json. */
export interface GymSessionRequest {
  started_at: string;
  ended_at: string;
  pauses?: GymPause[];
  /** How many rests the timer counted, and their seconds summed. */
  rests?: number;
  rest_s?: number;
  /** «Show exercises» on its post; true when absent. */
  show_exercises?: boolean;
  sets?: GymSet[];
  /** The key of the plan it followed (TASK-411 C); absent without one. */
  plan?: string;
  /** "manual" for a workout written by hand afterwards (TASK-484,
   * ADR-0395, fixtures/gym-session-manual.json): its sets none of them
   * live, no pauses, rests or plan, ended before now; out of the levels and
   * the leaderboard. Absent for one recorded ("muw"). "file" for a
   * workout another app or a watch saved in Apple Health (TASK-672,
   * ADR-0489, fixtures/gym-session-health.json): no sets, pauses, rests,
   * plan or stretching, its heart rate when the watch wrote one, ended
   * before now. Only to an API with TASK-672 part S: an older one answers
   * 422. */
  source?: GymSource;
  /** The heart rate a watch wrote in Apple Health during the workout
   * (TASK-385 part G, fixtures/gym-session-heart.json), both or neither,
   * HEART_BPM_MIN–HEART_BPM_MAX, the average not above the maximum; never
   * on a workout written by hand. Only to an API with part G: an older one
   * answers 422. */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  /** «Show heart rate»: whether others see it; true when left out. */
  heart_shown?: boolean;
  /** The stretching at its end (TASK-466 part C); never on a workout
   * written by hand. Only to an API with part C: an older one answers
   * 422. */
  stretch?: GymStretch;
}

/** Where a workout comes from (TASK-484): recorded, written by hand, or
 * one of another app added from Apple Health (TASK-672). */
export const GYM_SOURCES = ["muw", "manual", "file"] as const;
export type GymSource = (typeof GYM_SOURCES)[number];

/** The workout as saved: 201 the first time, then 200 with it unchanged.
 * `duration_s` is the API's: from start to end without the pauses. */
export interface GymSession {
  id: string;
  started_at: string;
  duration_s: number;
  rests: number;
  rest_s: number;
  show_exercises: boolean;
  sets: GymSet[];
  /** The key of the plan it followed; absent without one. */
  plan?: string;
  /** Where it comes from (TASK-484); missing from an API older than it. */
  source?: GymSource;
  /** The three only for a workout sent with its heart rate (part G). */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  heart_shown?: boolean;
  /** Only for a workout sent with its stretching (TASK-466 part C). */
  stretch?: GymStretch;
}

/** GET /drawings/{id}/exercises: what the post of a workout shows; 404
 * when its owner hides them, or for an app that does not read `gym` and
 * `trackless` (X-MuW-Reads). */
export interface GymExercises {
  rests: number;
  rest_s: number;
  sets: GymSet[];
  /** The levels this workout reached first (part E), the highest first;
   * missing from an API older than TASK-385 E. */
  new_levels?: GymLevel[];
  /** Its heart rate (part G): when its owner shows it, and always to the
   * owner; missing otherwise. */
  heart_avg_bpm?: number;
  heart_max_bpm?: number;
  /** The stretching at its end (TASK-466 part C); missing without it. */
  stretch?: GymStretch;
}

/** What a milestone reads (docs/sports/gym.md «I tipi di serie»): the kg of
 * a load (per hand for a dumbbell), the reps of a set of the body, the
 * seconds of a timed set or of a machine without distance, the metres of a
 * cardio block. */
export const GYM_LEVEL_MEASURES = [
  "load_kg",
  "reps",
  "duration_s",
  "distance_m",
] as const;
export type GymLevelMeasure = (typeof GYM_LEVEL_MEASURES)[number];

/** The level of an exercise of the catalog (TASK-385 E, ADR-0327 point 9):
 * its best set under the cap, of every workout of the account, private ones
 * too; `level` 1–7 is the figure `figures[level - 1]` of
 * fixtures/gym-exercises.json. Mirrors gym_levels.py. */
export interface GymLevel {
  exercise: string;
  level: number;
  value: number;
  measure: GymLevelMeasure;
}

/** A row of the monthly leaderboard (TASK-385 F, ADR-0327 point 9): a
 * person's best live set of the month, read as the milestones read it. A
 * tie goes to the set logged first. */
export interface GymLeaderboardRow {
  /** 1 is the first; a row kept apart by a block is missing, the others
   * keep their rank. */
  rank: number;
  user: { public_id: string; username: string };
  value: number;
  /** The post of the workout: open it, report it. */
  drawing_id: string;
}

/** GET /gym/leaderboard?exercise=&month=: a calendar month of Rome
 * (YYYY-MM, this one when not asked), the first 50 and who asks. Mirrors
 * gym_leaderboard.py. */
export interface GymLeaderboard {
  month: string;
  exercise: string;
  measure: GymLevelMeasure;
  /** Everyone on it, the rows kept apart too. */
  people: number;
  rows: GymLeaderboardRow[];
  mine: GymLeaderboardRow | null;
}

/** The people a leaderboard needs for its first to be a «Winner», once its
 * month has ended (the user's choice of 2026-11-06). */
export const GYM_WINNER_PEOPLE = 3;

/** A workout of the gym calendar (TASK-411 B, ADR-0341 point 2). */
export interface GymCalendarWorkout {
  /** The key the app gave it, as in /me/activities. */
  id: string;
  started_at: string;
  /** Pauses left out, rests in. */
  duration_s: number;
  /** Its post, when it has one the moderation has not hidden. */
  drawing_id: string | null;
  /** The name of the plan it followed (TASK-411 C); null for none, and
   * missing from an API older than part C. */
  plan?: string | null;
}

/** A day of a plan gone by without a workout of it (TASK-411 C). */
export interface GymCalendarSkipped {
  day: number;
  /** The plan's name. */
  plan: string;
  /** Which of its workouts were missed, by their `day` in the plan (1 Monday
   * to 7 Sunday): one moved is missed on another day of the week. Only when
   * the plan has changes that week (TASK-690 part C2). */
  plan_days?: number[];
}

/** A day of the month with at least one workout, on the asked time zone. */
export interface GymCalendarDay {
  /** 1–31. */
  day: number;
  /** The first first. */
  workouts: GymCalendarWorkout[];
}

/** GET /me/gym-calendar?tz=&month=: one's own workouts at the gym in a month
 * of the calendar on `tz` (YYYY-MM, this one when not asked), only the days
 * with a workout; and the last workout of all, for «Last workout» in Draw.
 * Only the owner. Mirrors gym_calendar.py. */
export interface GymCalendar {
  month: string;
  tz: string;
  count: number;
  duration_s: number;
  days: GymCalendarDay[];
  last: GymCalendarWorkout | null;
  /** Missing from an API older than TASK-411 C. */
  skipped?: GymCalendarSkipped[];
}

/** An exercise of a plan (TASK-411 C, ADR-0341 point 3): how many sets, and
 * the values aimed at, each optional, of the fields of its kind only. */
export interface GymPlanItem {
  exercise?: string;
  name?: string;
  kind: GymSetKind;
  /** 1–20. */
  sets: number;
  reps?: number;
  load_kg?: number;
  duration_s?: number;
  distance_m?: number;
  speed_kmh?: number;
  incline_pct?: number;
  level?: number;
  floors?: number;
  /** The superset or circuit it is part of (TASK-613, ADR-0483); absent
   * from an exercise done on its own, and from an API older than it. An
   * app older than it reads the plan and does its exercises in order. */
  group?: GymPlanGroup;
}

/** The two kinds of a group of exercises done in turn (TASK-613, ADR-0483):
 * a superset of 2–3, a circuit of 3–10. */
export const GYM_PLAN_GROUP_KINDS = ["superset", "circuit"] as const;
export type GymPlanGroupKind = (typeof GYM_PLAN_GROUP_KINDS)[number];

/** How many exercises a group of each kind has, at least and at most. */
export const GYM_PLAN_GROUP_SIZES: Readonly<
  Record<GymPlanGroupKind, { min: number; max: number }>
> = {
  superset: { min: 2, max: 3 },
  circuit: { min: 3, max: 10 },
};

/** The most groups a list of exercises has (30 exercises, 2 a group). */
export const MAX_GYM_PLAN_GROUPS = 15;

/** A superset or a circuit (mirrors gym_plans.py `GymPlanGroupBody`): the
 * same on every item of it. Its items are consecutive in their list, of
 * its kind's size, and have the same `sets`: the rounds. */
export interface GymPlanGroup {
  /** 1–15, once in a list: which group of the list. */
  n: number;
  kind: GymPlanGroupKind;
  /** A circuit's change between its stations, 0–120 s; never a
   * superset's, which goes straight to the next exercise. */
  change_s?: number;
  /** The rest after a round, 10–600 s; absent: the one chosen last. */
  rest_s?: number;
}

/** PUT /me/gym-plans/{key}: a plan without its key. Sent older than the one
 * kept, it does not replace it. */
export interface GymPlanRequest {
  /** 1–40 characters. */
  name: string;
  /** The days of the week it is for, 1 Monday to 7 Sunday. */
  days: number[];
  /** At most 30, in order. */
  items: GymPlanItem[];
  /** Its place among the account's plans, 0–100. */
  position: number;
  /** When the phone last changed it. */
  updated_at: string;
  /** Its weeks, when made with the guide; null makes it a plan of one
   * workout again; absent from a plan without (and from an API older than
   * migration 0066). Sent, the API keeps `days` as its days. */
  program?: GymProgram | null;
  /** The workouts moved or skipped in single weeks (TASK-690 part C2), each
   * once a week; null or empty takes them all back; absent from a plan
   * without. Send it only to an API that knows it: one older than migration
   * 0143 refuses the whole plan (422).
   * Past MAX_GYM_PLAN_WEEK_CHANGES the API drops the oldest weeks. */
  week_changes?: GymPlanWeekChange[] | null;
}

/** A workout moved or skipped in one week only (mirrors gym_plans.py
 * `GymPlanWeekChangeBody`); two that change places are two of these. What
 * there is on a day after them: the cases of fixtures/gym-week-changes.json,
 * which the API and the app both pass. */
export interface GymPlanWeekChange {
  /** The Monday of its week, YYYY-MM-DD: a date, never an instant. */
  week: string;
  /** The day the plan has the workout on, 1 Monday to 7 Sunday: that of the
   * plan, also when it is moved a second time. */
  day: number;
  /** The day it is done on that week, not `day`; null: skipped. */
  to: number | null;
}

/** How many changes of single weeks a plan keeps. */
export const MAX_GYM_PLAN_WEEK_CHANGES = 200;

/** What the guide asks first: more muscle, more strength, tone, fitness. */
export const GYM_PLAN_GOALS = ["muscle", "strength", "tone", "fit"] as const;
export type GymPlanGoal = (typeof GYM_PLAN_GOALS)[number];

/** How the weeks of a program change: more load each week, more reps each
 * week, two weeks in turn, always the same. */
export const GYM_PLAN_MODES = ["load", "reps", "alternate", "same"] as const;
export type GymPlanMode = (typeof GYM_PLAN_MODES)[number];

/** The kinds of a run day (TASK-433 C): easy, intervals, long. */
export const GYM_RUN_KINDS = ["easy", "intervals", "long"] as const;
export type GymRunKind = (typeof GYM_RUN_KINDS)[number];

/** The run of a run day (mirrors gym_plans.py `GymPlanRunBody`): an easy or
 * long run is a distance or a time; intervals are `reps`, each `rep_m`
 * metres or `rep_s` seconds. */
export interface GymPlanRun {
  kind: GymRunKind;
  /** 100–100 000 m. */
  distance_m?: number;
  /** 60 s – 6 h. */
  duration_s?: number;
  /** 1–50. */
  reps?: number;
  /** 50–5000 m. */
  rep_m?: number;
  /** 10–1800 s. */
  rep_s?: number;
}

/** The sports of a day out that is not a run (TASK-461 B and C, ADR-0371):
 * a run day stays a `run`, which an app older than the outings shows. */
export const GYM_OUTING_SPORTS = [
  "walk",
  "hike",
  "bike",
  "gravel",
  "mtb",
  "swim",
  "paddle",
] as const;
export type GymOutingSport = (typeof GYM_OUTING_SPORTS)[number];

/** Easy, intervals (a swim's sets too) and long as for a run; brisk, the
 * quality day on foot; climb, a hike measured by its climb. */
export const GYM_OUTING_KINDS = [
  "easy",
  "intervals",
  "long",
  "brisk",
  "climb",
] as const;
export type GymOutingKind = (typeof GYM_OUTING_KINDS)[number];

/** A day out of a plan that is not a run (mirrors gym_plans.py
 * `GymPlanOutingBody`): a distance or a time, or `reps` each `rep_m` metres
 * or `rep_s` seconds; on foot also the metres of climb (a `climb` is a
 * hike's climb, a distance or a time besides at most); a swim says its
 * water. */
export interface GymPlanOuting {
  sport: GymOutingSport;
  kind: GymOutingKind;
  /** 100 m – 300 km; at most 10 km swimming, 100 km on foot or paddling. */
  distance_m?: number;
  /** 60 s – 12 h. */
  duration_s?: number;
  /** 1–50. */
  reps?: number;
  /** 25–5000 m. */
  rep_m?: number;
  /** 10–1800 s. */
  rep_s?: number;
  /** 50–5000 m of climb to look for: on foot only. */
  climb_m?: number;
  /** A swim only: in a pool (true) or in open water (false). */
  pool?: boolean;
}

/** What a plan leads to (mirrors gym_plans.py `GymPlanTargetBody`): its
 * last day is a distance of a sport, or a hike's climb. */
export interface GymPlanTarget {
  sport: "run" | GymOutingSport;
  /** 500 m – 300 km; or */
  distance_m?: number;
  /** 100–5000 m, a hike's. */
  climb_m?: number;
  /** YYYY-MM-DD, the day of the race or of the outing; absent: when ready. */
  on?: string;
}

/** A workout of a program: its day of the week, its name, its exercises;
 * a run day (TASK-433 C) has its `run` and no exercises, a day out of
 * another sport (TASK-461 B) its `outing` and neither. An app older than
 * the outings shows no «Today» for a day out and keeps its `outing` when it
 * saves the plan again. */
export interface GymPlanSession {
  /** 1 Monday to 7 Sunday, once a week. */
  day: number;
  /** 1–40 characters. */
  name: string;
  /** At most 30, in order; empty on a run day. */
  items: GymPlanItem[];
  /** Absent from a workout of the gym, and from an API older than
   * TASK-433 C. */
  run?: GymPlanRun;
  /** Absent from a workout of the gym and from a run day; and from an API
   * older than TASK-461 B. */
  outing?: GymPlanOuting;
}

/** A week of the cycle written by hand, in place of the one worked out. */
export interface GymPlanWeek {
  /** 2 to the program's `weeks`. */
  week: number;
  sessions: GymPlanSession[];
}

/** How the owner of a plan with run days runs (mirrors gym_plans.py
 * `GymPlanRunnerBody`), asked by the guide: the paces of the run days are
 * worked out from it on the phone. */
export interface GymPlanRunner {
  /** Seconds a kilometre over 10 km, 180–900. */
  pace_10k_s: number;
  /** The longest run done without strain: a distance (1–60 km) or a time
   * (10 min – 6 h), one of the two. */
  long_m?: number;
  long_s?: number;
}

/** How a workout of a plan went, asked at its end (TASK-488, ADR-0396). */
export const GYM_PLAN_FEELS = ["easy", "right", "hard"] as const;
export type GymPlanFeel = (typeof GYM_PLAN_FEELS)[number];

/** The most steps a day moves away from its mode's. */
export const MAX_GYM_ADAPT_STEPS = 24;

/** A day of the week the plan adapted to its answers (mirrors gym_plans.py
 * `GymPlanAdaptDayBody`): the phone adds `steps` to the steps of every week
 * it works out for that day. */
export interface GymPlanAdaptDay {
  /** 1 Monday to 7 Sunday, a day the plan has a workout on. */
  day: number;
  /** Steps more (or fewer) than the mode's, −24 to 24. */
  steps: number;
  /** «Hard» answers in a row, 0–2: the second steps back. */
  hard: number;
  /** The last answer, for the mark beside the day. */
  last: GymPlanFeel;
}

/** The plan that adapts to how its workouts went (mirrors gym_plans.py
 * `GymPlanAdaptBody`, TASK-488). */
export interface GymPlanAdapt {
  /** Turned off by its owner: no question, the weeks as the mode says. */
  off: boolean;
  /** At most 7, a day once. */
  days: GymPlanAdaptDay[];
}

/** The weeks of a plan made with the guide (mirrors gym_plans.py): the
 * phone works out each week's values from `sessions` and `mode`. */
export interface GymProgram {
  goal?: GymPlanGoal;
  /** YYYY-MM-DD: the cycle's weeks are counted from its Monday. */
  starts_on: string;
  /** 1–24: a cycle of the gym is 4, 6 or 8; a plan with a `target` runs
   * up to 24 weeks to its day. */
  weeks: number;
  mode: GymPlanMode;
  /** The kg added at each step, 0–20. */
  step_kg: number;
  /** The rest between sets the guide proposed, 10–600 s. */
  rest_s?: number;
  /** The first week: 1–7 workouts. */
  sessions: GymPlanSession[];
  /** The weeks written by hand, each once. */
  custom: GymPlanWeek[];
  /** How its owner runs; absent without run days, and from an API older
   * than the paces. */
  runner?: GymPlanRunner;
  /** What it leads to (TASK-461 B and C); absent from a cycle that
   * repeats, and from an API older than the targets. */
  target?: GymPlanTarget;
  /** How its days adapted to the answers (TASK-488, ADR-0396); absent from
   * a plan nobody answered for, and from an API older than it. */
  adapt?: GymPlanAdapt;
  /** A shape every run (TASK-600, ADR-0466): the table the phone works out
   * each run's shape from. Only with a `target` run of 5 km, 10 km or the
   * half (the API drops it otherwise); absent from a plan without, and from
   * an API older than it. */
  shapes?: GymPlanShapeSet;
}

/** The tables of shapes of a plan's runs (mirrors gym_plans.py
 * `ShapeSet`): a table changed later is a new name, so a plan already made
 * keeps its shapes. */
export const GYM_PLAN_SHAPE_SETS = ["v1"] as const;
export type GymPlanShapeSet = (typeof GYM_PLAN_SHAPE_SETS)[number];

/** The runs a plan with shapes leads to (mirrors gym_plans.py
 * `SHAPE_TARGETS_M`): 5 km, 10 km, the half marathon. */
export const GYM_PLAN_SHAPE_TARGETS_M = [5000, 10_000, 21_097] as const;

/** A plan as kept, with the key the phone chose. */
export interface GymPlan extends GymPlanRequest {
  key: string;
}

/** GET /me/gym-plans: one's own, at most 20, in their order. */
export interface GymPlans {
  plans: GymPlan[];
}

/** How many plans an account keeps, and exercises a plan has. */
export const MAX_GYM_PLANS = 20;
export const MAX_GYM_PLAN_ITEMS = 30;
/** The weeks of a cycle, and exercises of a whole program. */
export const MAX_GYM_PLAN_WEEKS = 24;
export const MAX_GYM_PROGRAM_ITEMS = 300;

/** PUT /me/gym-sessions/{key}/show-exercises. */
export interface ShowExercisesRequest {
  show: boolean;
}
