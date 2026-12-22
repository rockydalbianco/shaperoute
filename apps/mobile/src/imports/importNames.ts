/**
 * The names Strong and Hevy give their exercises, mapped to MuW's catalog
 * (TASK-643 part A, the user's «Sì» of 2026-12-22): the common ones, as
 * both apps write them («Bench Press (Barbell)»). A name not here stays
 * the exercise's own, with the name of the file, as «+ Exercise» makes
 * one; its history is found by its name (gym_history.py `same_name`).
 * Every key is one of catalog.ts: importNames.test.ts checks.
 */

/** A name as the table holds it: lower case, its spaces tidied. */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/** The names of each key of the catalog. */
export const NAMES_BY_KEY: Readonly<Record<string, readonly string[]>> = {
  bench_press: ["bench press (barbell)", "bench press", "barbell bench press"],
  incline_bench_press: ["incline bench press (barbell)", "incline bench press"],
  decline_bench_press: ["decline bench press (barbell)", "decline bench press"],
  dumbbell_bench_press: ["bench press (dumbbell)", "dumbbell bench press"],
  dumbbell_fly: ["chest fly (dumbbell)", "dumbbell fly", "fly (dumbbell)"],
  chest_press_machine: ["chest press (machine)", "chest press"],
  incline_chest_press_machine: ["incline chest press (machine)"],
  smith_bench_press: ["bench press (smith machine)", "smith machine bench press"],
  pec_deck: [
    "chest fly (machine)",
    "pec deck (machine)",
    "pec deck",
    "butterfly (pec deck)",
  ],
  cable_crossover: ["cable crossover", "chest fly (cable)", "cable fly crossovers"],
  push_up: ["push up", "push-up", "push ups", "push-ups"],
  dips: ["chest dip", "triceps dip", "dips", "dip"],
  assisted_dip: ["chest dip (assisted)", "triceps dip (assisted)", "assisted dip"],
  deadlift: ["deadlift (barbell)", "deadlift", "conventional deadlift"],
  pull_up: ["pull up", "pull-up", "pull ups", "pull up (weighted)", "weighted pull up"],
  chin_up: ["chin up", "chin-up", "chin ups"],
  assisted_pull_up: ["pull up (assisted)", "assisted pull up", "chin up (assisted)"],
  lat_pulldown: ["lat pulldown (cable)", "lat pulldown (machine)", "lat pulldown"],
  seated_cable_row: [
    "seated row (cable)",
    "seated cable row",
    "seated cable row - v grip (cable)",
    "seated cable row - bar grip",
  ],
  row_machine: ["seated row (machine)", "iso-lateral row (machine)", "row (machine)"],
  barbell_row: ["bent over row (barbell)", "barbell row", "pendlay row (barbell)"],
  dumbbell_row: [
    "bent over one arm row (dumbbell)",
    "dumbbell row",
    "single arm row (dumbbell)",
  ],
  t_bar_row: ["t bar row", "t-bar row"],
  straight_arm_pulldown: [
    "straight arm pulldown (cable)",
    "straight arm lat pulldown (cable)",
  ],
  pullover_machine: ["pullover (machine)"],
  back_extension: [
    "back extension",
    "hyperextension",
    "back extension (hyperextension)",
  ],
  back_extension_machine: ["back extension (machine)"],
  superman: ["superman"],
  bodyweight_squat: ["air squat", "squat (bodyweight)", "bodyweight squat"],
  back_squat: ["squat (barbell)", "back squat", "back squat (barbell)", "full squat"],
  front_squat: ["front squat (barbell)", "front squat"],
  smith_squat: ["squat (smith machine)", "smith machine squat"],
  leg_press: ["leg press", "leg press (machine)"],
  hack_squat: ["hack squat", "hack squat (machine)"],
  leg_extension: ["leg extension (machine)", "leg extension"],
  leg_curl: ["lying leg curl (machine)", "lying leg curl", "leg curl"],
  seated_leg_curl: ["seated leg curl (machine)", "seated leg curl"],
  romanian_deadlift: ["romanian deadlift (barbell)", "romanian deadlift"],
  lunge: [
    "lunge (dumbbell)",
    "lunge (barbell)",
    "lunge",
    "walking lunge",
    "walking lunge (dumbbell)",
  ],
  bulgarian_split_squat: ["bulgarian split squat", "bulgarian split squat (dumbbell)"],
  step_up: ["step up", "step-up", "step up (dumbbell)"],
  hip_thrust: ["hip thrust (barbell)", "hip thrust"],
  hip_thrust_machine: ["hip thrust (machine)"],
  glute_bridge: ["glute bridge"],
  glute_machine: ["glute kickback (machine)"],
  cable_glute_kickback: ["glute kickback (cable)", "cable kickback"],
  hip_abduction: ["hip abduction (machine)", "hip abductor (machine)"],
  hip_adduction: ["hip adduction (machine)", "hip adductor (machine)"],
  standing_calf_raise: [
    "standing calf raise (machine)",
    "standing calf raise",
    "standing calf raise (barbell)",
    "calf raise",
  ],
  seated_calf_raise: ["seated calf raise (machine)", "seated calf raise"],
  overhead_press: [
    "overhead press (barbell)",
    "overhead press",
    "strict military press (barbell)",
    "shoulder press (barbell)",
  ],
  dumbbell_shoulder_press: [
    "shoulder press (dumbbell)",
    "overhead press (dumbbell)",
    "seated shoulder press (dumbbell)",
  ],
  shoulder_press_machine: [
    "shoulder press (machine)",
    "shoulder press (machine plates)",
  ],
  lateral_raise: ["lateral raise (dumbbell)", "lateral raise"],
  lateral_raise_machine: ["lateral raise (machine)"],
  cable_lateral_raise: ["lateral raise (cable)", "single arm lateral raise (cable)"],
  front_raise: ["front raise (dumbbell)", "front raise (barbell)", "front raise"],
  rear_delt_fly: ["reverse fly (dumbbell)", "rear delt reverse fly (dumbbell)"],
  reverse_pec_deck: [
    "reverse fly (machine)",
    "rear delt reverse fly (machine)",
    "reverse machine fly",
  ],
  face_pull: ["face pull (cable)", "face pull"],
  upright_row: ["upright row (barbell)", "upright row"],
  shrug: ["shrug (barbell)", "shrug (dumbbell)", "shrug"],
  barbell_curl: ["bicep curl (barbell)", "biceps curl (barbell)", "barbell curl"],
  dumbbell_curl: ["bicep curl (dumbbell)", "biceps curl (dumbbell)", "dumbbell curl"],
  hammer_curl: ["hammer curl (dumbbell)", "hammer curl"],
  preacher_curl: [
    "preacher curl (barbell)",
    "preacher curl (dumbbell)",
    "preacher curl",
  ],
  cable_curl: ["bicep curl (cable)", "biceps curl (cable)", "cable curl"],
  biceps_curl_machine: [
    "bicep curl (machine)",
    "biceps curl (machine)",
    "preacher curl (machine)",
  ],
  triceps_pushdown: [
    "triceps pushdown (cable - straight bar)",
    "triceps pushdown",
    "triceps pushdown (cable)",
    "triceps rope pushdown",
    "tricep pushdown",
  ],
  skull_crusher: [
    "skullcrusher (barbell)",
    "skull crusher (barbell)",
    "lying triceps extension (barbell)",
  ],
  overhead_triceps_extension: [
    "triceps extension (dumbbell)",
    "overhead triceps extension (cable)",
    "triceps extension (cable)",
    "overhead triceps extension",
  ],
  close_grip_bench_press: [
    "bench press - close grip (barbell)",
    "close grip bench press",
  ],
  triceps_machine: ["triceps extension (machine)"],
  wrist_curl: ["wrist curl (barbell)", "wrist curl (dumbbell)"],
  crunch: ["crunch", "crunches"],
  ab_crunch_machine: ["crunch (machine)", "ab crunch machine"],
  cable_crunch: ["cable crunch", "crunch (cable)"],
  hanging_leg_raise: ["hanging leg raise"],
  russian_twist: ["russian twist"],
  torso_rotation_machine: ["torso rotation (machine)", "torso rotation"],
  ab_wheel: ["ab wheel", "ab wheel rollout"],
  plank: ["plank"],
  side_plank: ["side plank"],
  wall_sit: ["wall sit"],
  mountain_climber: ["mountain climber", "mountain climbers"],
  power_clean: ["power clean"],
  snatch: ["snatch (barbell)", "power snatch (barbell)", "snatch"],
  kettlebell_swing: ["kettlebell swing"],
  farmer_carry: ["farmers walk", "farmer's walk", "farmer carry"],
  burpee: ["burpee", "burpees"],
  box_jump: ["box jump"],
  battle_ropes: ["battle ropes"],
  treadmill: ["running (treadmill)", "treadmill", "walking (treadmill)"],
  exercise_bike: [
    "cycling (indoor)",
    "stationary bike",
    "exercise bike",
    "cycling (stationary)",
  ],
  spin_bike: ["spinning", "spin bike"],
  air_bike: ["air bike", "assault bike"],
  elliptical: ["elliptical trainer", "elliptical machine", "elliptical"],
  rowing_machine: ["rowing (machine)", "rowing machine", "rower"],
  ski_machine: ["ski erg", "skierg", "ski ergometer"],
  stair_climber: ["stair machine", "stair climber", "stairmaster"],
  stepper: ["stepper"],
  jump_rope: ["jump rope"],
};

/** Each name of the table, by `nameKey`, to its key of the catalog. */
export const IMPORT_NAMES: ReadonlyMap<string, string> = new Map(
  Object.entries(NAMES_BY_KEY).flatMap(([key, names]) =>
    names.map((name) => [nameKey(name), key] as const),
  ),
);

/** The key of the catalog of a name of a file; null for one MuW lacks. */
export function catalogKeyOf(name: string): string | null {
  return IMPORT_NAMES.get(nameKey(name)) ?? null;
}
