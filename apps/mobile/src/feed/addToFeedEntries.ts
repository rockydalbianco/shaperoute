import { filesText } from "../imports/importFile";
import type { ImageSourcePropType } from "react-native";

import { t } from "../i18n";
import { ROUTES_ONLY } from "../routesOnly/routesOnly";

/**
 * The entries of the Feed's «+» (TASK-481, ADR-0390), in the user's order:
 * «Record now», «Already recorded» (TASK-481 part F), «Photos only», «From
 * a file», «From Apple Health» (TASK-598 part A, there only with a reader
 * of its workouts), then «Sleep» (TASK-467 E),
 * «Gym workout» (TASK-484), «Workout plan» (TASK-485), «Stretching
 * routine» (TASK-466 part EB) and «Recipe» (TASK-564 part C2). Only the ready
 * ones are listed, with no «Soon»: each of the last three adds its own line
 * here, at its place in the order, when its flow is in the app. «Gym
 * workout» and «Workout plan» are always ready: the «+» is there only with
 * an account; with no plans the second says how to make one, and so does
 * «Stretching routine» with no routines. «Already
 * recorded» is always ready too: with no activity left to post, its flow
 * says so. «Recipe» is there only while the users' recipes are on. Each
 * has its line sign (TASK-509, `ADD_TO_FEED_ICONS`), left
 * of its words: an entry added here without one does not compile.
 */
export type AddToFeedEntryId =
  | "record"
  | "done"
  | "photos"
  | "file"
  | "health"
  | "sleep"
  | "gym"
  | "plan"
  | "routine"
  | "recipe";

/**
 * The entries' signs: Lucide's icons (ISC, `assets/ui/icons/`), white and
 * coloured by `tintColor`, as the ones under a post (TASK-444). The
 * dumbbell is the gym's of the tab bar, at the size of these. Beside the
 * entries and not in them: an entry stays its id and its words.
 */
export const ADD_TO_FEED_ICONS = {
  record: require("../../assets/ui/icons/circle-dot.png"),
  done: require("../../assets/ui/icons/history.png"),
  photos: require("../../assets/ui/icons/images.png"),
  file: require("../../assets/ui/icons/file-up.png"),
  health: require("../../assets/ui/icons/heart-pulse.png"),
  sleep: require("../../assets/ui/icons/moon.png"),
  gym: require("../../assets/ui/icons/dumbbell.png"),
  plan: require("../../assets/ui/icons/clipboard-list.png"),
  routine: require("../../assets/ui/icons/list-ordered.png"),
  recipe: require("../../assets/ui/icons/utensils.png"),
} satisfies Record<AddToFeedEntryId, ImageSourcePropType>;

export type AddToFeedEntry = {
  id: AddToFeedEntryId;
  title: string;
  detail: string;
};

/** The entries of MuW for routes only: those that post a run or a drawing. */
const ROUTE_ENTRIES: readonly AddToFeedEntryId[] = ["record", "done", "file", "health"];

type Ready = {
  /** The Feed knows how to start a recording (App.tsx gives it). */
  record: boolean;
  /** The app was built with the file picker (`filePickerAvailable()`). */
  filePicker: boolean;
  /** The phone can read Apple Health's workouts and routes (TASK-598 part
   * A, `healthRoutes()`): false when left out. */
  health?: boolean;
  /** The sleep is on and the phone can read it (TASK-467 part E): false
   * when left out, as in every build until part C. */
  sleep?: boolean;
  /** The users' recipes are on (TASK-564, `USER_RECIPES_ON`): false when
   * left out, as in every build until part E. */
  recipe?: boolean;
  /** MuW for routes only: the tests say it. */
  routesOnly?: boolean;
};

/** The entries the sheet lists, in order, with their texts. */
export function addToFeedEntries({
  record,
  filePicker,
  health = false,
  sleep = false,
  recipe = false,
  routesOnly = ROUTES_ONLY,
}: Ready): AddToFeedEntry[] {
  const all: [boolean, AddToFeedEntry][] = [
    [
      record,
      { id: "record", title: t("Record now"), detail: t("Start an activity now") },
    ],
    [
      true,
      {
        id: "done",
        title: t("Already recorded"),
        detail: t("Post an activity from My activities"),
      },
    ],
    [
      true,
      {
        id: "photos",
        title: t("Photos only"),
        detail: t("Up to 10 photos, also from Instagram"),
      },
    ],
    [
      filePicker,
      {
        id: "file",
        title: t("From a file"),
        detail: filesText(),
      },
    ],
    [
      health,
      {
        id: "health",
        title: t("From Apple Health"),
        detail: t("Workouts with a route from your watch and other apps"),
      },
    ],
    [
      sleep,
      {
        id: "sleep",
        title: t("Sleep"),
        detail: t("Last night's sleep score, from Apple Health"),
      },
    ],
    [
      true,
      {
        id: "gym",
        title: t("Gym workout"),
        detail: t("A workout you already did, written by hand"),
      },
    ],
    [
      true,
      {
        id: "plan",
        title: t("Workout plan"),
        detail: t("Share one of your gym plans"),
      },
    ],
    [
      true,
      {
        id: "routine",
        title: t("Stretching routine"),
        detail: t("Share one of your routines"),
      },
    ],
    [
      recipe,
      {
        id: "recipe",
        title: t("Recipe"),
        detail: t("Share a recipe of yours, with photo and steps"),
      },
    ],
  ];
  return all
    .filter(([ready, { id }]) => ready && (!routesOnly || ROUTE_ENTRIES.includes(id)))
    .map(([, entry]) => entry);
}
