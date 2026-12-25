import type { Language } from "../i18n/languages";

/**
 * Which muscles each exercise works, for the body drawn beside its figure
 * (TASK-465, ADR-0376, the user's «fai vedere sull'omino in un altro quale
 * muscolo alleni» and «B, sagoma accanto» of 2026-11-11). The catalog only
 * knows an exercise's group; this table is the app's alone, as `MOVE_OF`
 * is: it draws, it measures nothing.
 *
 * Since the user's «Sì, A» of 2026-12-16 the body is finer: the back in
 * five (upper, inner, outer, lower and the rear delts), the chest high and
 * low, the shoulder in front and on the side, the calf and the soleus, so
 * that a row, a pull-down and a shrug no longer light the same place.
 *
 * The names are here in the app's five languages and not through `t()`,
 * as the groups' are in groups.ts.
 */
export const MUSCLES = [
  "upper_chest",
  "chest",
  "front_delts",
  "shoulders",
  "biceps",
  "forearms",
  "abs",
  "obliques",
  "hip_flexors",
  "quads",
  "adductors",
  "traps",
  "mid_back",
  "lats",
  "lower_back",
  "rear_delts",
  "triceps",
  "glutes",
  "abductors",
  "hamstrings",
  "calves",
  "soleus",
] as const;

export type Muscle = (typeof MUSCLES)[number];

/** The body seen from the front or from the back. */
export type BodySide = "front" | "back";

/** The side of the body each muscle is drawn on. */
export const MUSCLE_SIDE: Readonly<Record<Muscle, BodySide>> = {
  upper_chest: "front",
  chest: "front",
  front_delts: "front",
  shoulders: "front",
  biceps: "front",
  forearms: "front",
  abs: "front",
  obliques: "front",
  hip_flexors: "front",
  quads: "front",
  adductors: "front",
  traps: "back",
  mid_back: "back",
  lats: "back",
  lower_back: "back",
  rear_delts: "back",
  triceps: "back",
  glutes: "back",
  abductors: "back",
  hamstrings: "back",
  calves: "back",
  soleus: "back",
};

type Names = Readonly<Record<Language, string>>;

function names(en: string, it: string, de: string, fr: string, es: string): Names {
  return { en, it, de, fr, es };
}

const NAMES: Readonly<Record<Muscle, Names>> = {
  upper_chest: names(
    "Upper chest",
    "Petto alto",
    "Obere Brust",
    "Haut des pectoraux",
    "Pecho superior",
  ),
  chest: names("Chest", "Petto", "Brust", "Pectoraux", "Pecho"),
  front_delts: names(
    "Front delts",
    "Deltoidi anteriori",
    "Vordere Schulter",
    "Deltoïdes antérieurs",
    "Deltoides anteriores",
  ),
  shoulders: names(
    "Side delts",
    "Deltoidi laterali",
    "Seitliche Schulter",
    "Deltoïdes latéraux",
    "Deltoides laterales",
  ),
  biceps: names("Biceps", "Bicipiti", "Bizeps", "Biceps", "Bíceps"),
  forearms: names("Forearms", "Avambracci", "Unterarme", "Avant-bras", "Antebrazos"),
  abs: names("Abs", "Addominali", "Bauchmuskeln", "Abdominaux", "Abdominales"),
  obliques: names(
    "Obliques",
    "Obliqui",
    "Schräge Bauchmuskeln",
    "Obliques",
    "Oblicuos",
  ),
  hip_flexors: names(
    "Hip flexors",
    "Flessori dell'anca",
    "Hüftbeuger",
    "Fléchisseurs de la hanche",
    "Flexores de cadera",
  ),
  quads: names("Quads", "Quadricipiti", "Quadrizeps", "Quadriceps", "Cuádriceps"),
  adductors: names("Adductors", "Adduttori", "Adduktoren", "Adducteurs", "Aductores"),
  traps: names(
    "Upper traps",
    "Trapezi superiori",
    "Oberer Trapezmuskel",
    "Trapèzes supérieurs",
    "Trapecios superiores",
  ),
  mid_back: names(
    "Mid back",
    "Schiena centrale",
    "Mittlerer Rücken",
    "Milieu du dos",
    "Espalda media",
  ),
  lats: names("Lats", "Dorsali", "Latissimus", "Dorsaux", "Dorsales"),
  lower_back: names("Lower back", "Lombari", "Unterer Rücken", "Lombaires", "Lumbares"),
  rear_delts: names(
    "Rear delts",
    "Deltoidi posteriori",
    "Hintere Schulter",
    "Deltoïdes postérieurs",
    "Deltoides posteriores",
  ),
  triceps: names("Triceps", "Tricipiti", "Trizeps", "Triceps", "Tríceps"),
  glutes: names("Glutes", "Glutei", "Gesäß", "Fessiers", "Glúteos"),
  abductors: names("Abductors", "Abduttori", "Abduktoren", "Abducteurs", "Abductores"),
  hamstrings: names(
    "Hamstrings",
    "Femorali",
    "Beinbeuger",
    "Ischio-jambiers",
    "Isquiotibiales",
  ),
  calves: names("Calves", "Polpacci", "Waden", "Mollets", "Gemelos"),
  soleus: names("Soleus", "Soleo", "Schollenmuskel", "Soléaire", "Sóleo"),
};

/** The words beside the names, in the guide and for the screen reader. */
const WORDS = {
  main: names(
    "Main muscles",
    "Muscoli principali",
    "Hauptmuskeln",
    "Muscles principaux",
    "Músculos principales",
  ),
  also: names("Also", "Anche", "Auch", "Aussi", "También"),
  front: names("Front", "Davanti", "Vorne", "Devant", "Delante"),
  back: names("Back", "Dietro", "Hinten", "Derrière", "Detrás"),
} as const;

export function muscleName(muscle: Muscle, language: Language): string {
  return NAMES[muscle][language];
}

export function muscleWord(word: keyof typeof WORDS, language: Language): string {
  return WORDS[word][language];
}

/** What an exercise works: the muscles it is done for, the first one the
 * one the small body shows, and those that help. */
export type Worked = {
  primary: readonly Muscle[];
  secondary: readonly Muscle[];
};

function work(primary: readonly Muscle[], secondary: readonly Muscle[] = []): Worked {
  return { primary, secondary };
}

const PRESS = work(["chest"], ["upper_chest", "front_delts", "triceps"]);
const FLY = work(["chest"], ["upper_chest", "front_delts"]);
const PULL = work(["lats"], ["biceps", "mid_back", "rear_delts", "forearms"]);
const ROW = work(["mid_back"], ["lats", "rear_delts", "biceps"]);
const HEAVY_ROW = work(["mid_back", "lats"], ["rear_delts", "biceps", "lower_back"]);
const SQUAT = work(["quads", "glutes"], ["hamstrings", "lower_back"]);
const SPLIT = work(["quads", "glutes"], ["hamstrings"]);
const SHOULDER_PRESS = work(
  ["front_delts", "shoulders"],
  ["triceps", "traps", "upper_chest"],
);
const REAR = work(["rear_delts"], ["mid_back", "traps"]);
const CURL = work(["biceps"], ["forearms"]);
const EXTENSION = work(["triceps"]);
const CRUNCH = work(["abs"], ["obliques"]);
const RUN = work(
  ["quads", "calves"],
  ["hamstrings", "glutes", "soleus", "hip_flexors"],
);
const BIKE = work(["quads"], ["glutes", "hamstrings", "calves"]);
const CLIMB = work(["quads", "glutes"], ["hamstrings", "calves"]);

/** Every exercise of the catalog, by its key (muscles.test.ts checks it). */
export const MUSCLES_OF: Readonly<Record<string, Worked>> = {
  bench_press: PRESS,
  incline_bench_press: work(["upper_chest"], ["chest", "front_delts", "triceps"]),
  decline_bench_press: work(["chest"], ["triceps", "front_delts"]),
  dumbbell_bench_press: PRESS,
  dumbbell_fly: FLY,
  chest_press_machine: PRESS,
  incline_chest_press_machine: work(
    ["upper_chest"],
    ["chest", "front_delts", "triceps"],
  ),
  smith_bench_press: PRESS,
  pec_deck: FLY,
  cable_crossover: work(["chest"], ["front_delts"]),
  push_up: work(["chest"], ["front_delts", "triceps", "abs"]),
  dips: work(["chest", "triceps"], ["front_delts"]),
  assisted_dip: work(["chest", "triceps"], ["front_delts"]),
  deadlift: work(
    ["lower_back", "glutes", "hamstrings"],
    ["quads", "traps", "lats", "forearms"],
  ),
  pull_up: PULL,
  chin_up: work(["lats", "biceps"], ["mid_back", "forearms"]),
  assisted_pull_up: PULL,
  lat_pulldown: PULL,
  seated_cable_row: ROW,
  row_machine: ROW,
  barbell_row: HEAVY_ROW,
  dumbbell_row: work(["lats"], ["mid_back", "rear_delts", "biceps"]),
  t_bar_row: HEAVY_ROW,
  straight_arm_pulldown: work(["lats"], ["triceps", "abs"]),
  pullover_machine: work(["lats"], ["chest", "triceps"]),
  back_extension: work(["lower_back"], ["glutes", "hamstrings"]),
  back_extension_machine: work(["lower_back"], ["glutes"]),
  superman: work(["lower_back"], ["glutes", "hamstrings", "mid_back"]),
  back_squat: SQUAT,
  front_squat: work(["quads"], ["glutes", "abs", "lower_back"]),
  smith_squat: SQUAT,
  leg_press: work(["quads"], ["glutes", "hamstrings"]),
  hack_squat: work(["quads"], ["glutes"]),
  leg_extension: work(["quads"]),
  leg_curl: work(["hamstrings"], ["calves"]),
  seated_leg_curl: work(["hamstrings"]),
  romanian_deadlift: work(["hamstrings", "glutes"], ["lower_back"]),
  lunge: SPLIT,
  bulgarian_split_squat: work(["quads", "glutes"], ["hamstrings", "hip_flexors"]),
  step_up: work(["quads", "glutes"], ["hamstrings", "calves"]),
  hip_thrust: work(["glutes"], ["hamstrings"]),
  hip_thrust_machine: work(["glutes"], ["hamstrings"]),
  glute_machine: work(["glutes"], ["hamstrings"]),
  cable_glute_kickback: work(["glutes"], ["hamstrings"]),
  hip_abduction: work(["abductors"], ["glutes"]),
  hip_adduction: work(["adductors"]),
  standing_calf_raise: work(["calves"], ["soleus"]),
  seated_calf_raise: work(["soleus"], ["calves"]),
  bodyweight_squat: SPLIT,
  glute_bridge: work(["glutes"], ["hamstrings", "lower_back"]),
  overhead_press: SHOULDER_PRESS,
  dumbbell_shoulder_press: SHOULDER_PRESS,
  shoulder_press_machine: SHOULDER_PRESS,
  lateral_raise: work(["shoulders"], ["traps", "front_delts"]),
  lateral_raise_machine: work(["shoulders"], ["traps"]),
  cable_lateral_raise: work(["shoulders"], ["traps", "front_delts"]),
  front_raise: work(["front_delts"], ["upper_chest", "shoulders"]),
  rear_delt_fly: REAR,
  reverse_pec_deck: REAR,
  face_pull: work(["rear_delts", "mid_back"], ["traps", "shoulders"]),
  shoulder_internal_rotation: work(["front_delts"], ["chest", "lats"]),
  shoulder_external_rotation: work(["rear_delts"], ["shoulders", "mid_back"]),
  upright_row: work(["shoulders", "traps"], ["front_delts", "biceps"]),
  shrug: work(["traps"], ["forearms"]),
  barbell_curl: CURL,
  dumbbell_curl: CURL,
  hammer_curl: work(["biceps", "forearms"]),
  preacher_curl: CURL,
  cable_curl: CURL,
  biceps_curl_machine: CURL,
  triceps_pushdown: EXTENSION,
  skull_crusher: EXTENSION,
  overhead_triceps_extension: EXTENSION,
  close_grip_bench_press: work(["triceps"], ["chest", "front_delts"]),
  triceps_machine: EXTENSION,
  wrist_curl: work(["forearms"]),
  crunch: CRUNCH,
  ab_crunch_machine: CRUNCH,
  cable_crunch: CRUNCH,
  hanging_leg_raise: work(["abs", "hip_flexors"], ["obliques", "forearms"]),
  russian_twist: work(["obliques"], ["abs", "hip_flexors"]),
  torso_rotation_machine: work(["obliques"], ["abs"]),
  ab_wheel: work(["abs"], ["lats", "front_delts"]),
  plank: work(["abs"], ["obliques", "front_delts"]),
  side_plank: work(["obliques"], ["abs", "abductors"]),
  mountain_climber: work(["abs", "hip_flexors"], ["front_delts", "quads", "obliques"]),
  wall_sit: work(["quads"], ["glutes", "calves"]),
  power_clean: work(
    ["quads", "glutes", "traps"],
    ["hamstrings", "lower_back", "front_delts", "calves"],
  ),
  snatch: work(["quads", "glutes", "shoulders"], ["hamstrings", "traps", "lower_back"]),
  kettlebell_swing: work(
    ["glutes", "hamstrings"],
    ["lower_back", "front_delts", "abs"],
  ),
  farmer_carry: work(["forearms", "traps"], ["abs", "quads", "calves"]),
  burpee: work(["quads", "chest"], ["front_delts", "triceps", "abs", "glutes"]),
  box_jump: work(["quads", "glutes"], ["calves", "hamstrings"]),
  battle_ropes: work(["front_delts", "shoulders"], ["forearms", "abs", "lats"]),
  treadmill: RUN,
  curved_treadmill: RUN,
  exercise_bike: BIKE,
  spin_bike: BIKE,
  recumbent_bike: BIKE,
  air_bike: work(["quads"], ["glutes", "calves", "front_delts", "chest"]),
  elliptical: CLIMB,
  rowing_machine: work(
    ["lats", "quads"],
    ["mid_back", "glutes", "hamstrings", "biceps", "lower_back"],
  ),
  ski_machine: work(["lats", "triceps"], ["abs", "front_delts"]),
  stair_climber: CLIMB,
  stepper: CLIMB,
  vertical_climber: work(
    ["quads", "lats"],
    ["glutes", "shoulders", "biceps", "calves"],
  ),
  arm_ergometer: work(["front_delts", "shoulders"], ["biceps", "triceps", "chest"]),
  jump_rope: work(["calves", "soleus"], ["quads", "shoulders", "forearms"]),
};

/** What an exercise of the catalog works; null for one the user named. */
export function musclesOf(exercise: { key: string } | string): Worked | null {
  const key = typeof exercise === "string" ? exercise : exercise.key;
  return MUSCLES_OF[key] ?? null;
}

/** The side the small body shows: where the first main muscle is. */
export function sideOf(worked: Worked): BodySide {
  return MUSCLE_SIDE[worked.primary[0]];
}

/** The names of `muscles` in a line; German writes its nouns with a
 * capital anywhere, the others only at the start of the line. */
function listed(
  muscles: readonly Muscle[],
  language: Language,
  capital: boolean,
): string {
  return muscles
    .map((muscle, index) => {
      const name = muscleName(muscle, language);
      return language === "de" || (capital && index === 0) ? name : name.toLowerCase();
    })
    .join(", ");
}

/** «Chest» or «Quads, glutes»: the names of `muscles`, in `language`;
 * without `capital`, as they go on after other words. */
export function muscleNames(
  muscles: readonly Muscle[],
  language: Language,
  { capital = true }: { capital?: boolean } = {},
): string {
  return listed(muscles, language, capital);
}

/** What the screen reader says for the body of an exercise: «Main muscles:
 * chest. Also: shoulders, triceps.», or the main ones alone. */
export function musclesLabel(
  worked: Worked,
  language: Language,
  { secondary = true }: { secondary?: boolean } = {},
): string {
  const main = `${muscleWord("main", language)}: ${listed(worked.primary, language, false)}.`;
  if (!secondary || worked.secondary.length === 0) {
    return main;
  }
  return `${main} ${muscleWord("also", language)}: ${listed(worked.secondary, language, false)}.`;
}
