import { NUTRITION_ON } from "../nutrition/nutritionOn";
import type { Sport } from "../settings/sport";
import {
  APP_PAGES,
  type BarPage as SkiBarPage,
  isSkiMode,
  SKI_PAGES,
} from "../skimode/skiMode";
import { OUTINGS_ON } from "../sportmode/outingsOn";
import { outingActivityOf } from "../sportmode/sportMode";

/**
 * The training mode (TASK-490, ADR-0398): with «Gym» chosen, MuW is an app
 * for training, as it is an app for skiing with «Ski» (TASK-429, ADR-0357).
 * Nothing new is kept for it: the mode is the sport already saved, so
 * choosing another sport brings the app back as always. «Stretching» stays
 * a sport like the others (the user's choice of 2026-11-22).
 */
export function isTrainingMode(sport: Sport): boolean {
  return sport === "gym";
}

/**
 * The «Outings» mode (TASK-526 part A, ADR-0421): cross-country skiing, ski
 * touring and mountaineering, sports without «Draw», each an app of its own
 * outings. Only while `outingsOn` (OUTINGS_ON, off until App.tsx draws the
 * pages).
 */
export function isOutingsMode(sport: Sport, outingsOn: boolean = OUTINGS_ON): boolean {
  return outingsOn && outingActivityOf(sport) !== null;
}

/** The ways the app can be: as always, for skiing, for training, for the
 * outings of a sport without «Draw». */
export type AppMode = "app" | "ski" | "training" | "outings";

export function modeOf(sport: Sport, outingsOn: boolean = OUTINGS_ON): AppMode {
  if (isSkiMode(sport)) {
    return "ski";
  }
  if (isTrainingMode(sport)) {
    return "training";
  }
  return isOutingsMode(sport, outingsOn) ? "outings" : "app";
}

/** A page of the tab bar, as the app names its screens. */
export type BarPage = SkiBarPage | "trainingWorkouts" | "trainingFood";

/**
 * The pages of the training mode: Feed, Today, Workouts, Food, Profile. As
 * in every mode, «Feed» stays first and «Profile» last, the mode's own
 * pages in between (the user's choice of 2026-11-24, part E). «Today» is
 * the page «choose» of the app, as in the ski mode: every way back to
 * «Draw» (the end of a workout, «Discard») lands on it. «Messages» has no
 * tab here: it opens from its button in the header. «Food» is the
 * «Nutrition» page of TASK-489 (part D): only while «Nutrition» is on,
 * else the bar has four tabs.
 */
export function trainingPagesOf(nutritionOn: boolean): readonly BarPage[] {
  return nutritionOn
    ? ["feed", "choose", "trainingWorkouts", "trainingFood", "profile"]
    : ["feed", "choose", "trainingWorkouts", "profile"];
}

export const TRAINING_PAGES: readonly BarPage[] = trainingPagesOf(NUTRITION_ON);

/**
 * A page of a mode's bar: the app's screens, and «Outings» (TASK-526),
 * which is no screen of App.tsx yet. It joins `BarPage` with the pull
 * request of App.tsx: in it now, App.tsx's `Screen` would not hold the bar.
 */
export type ModeBarPage = BarPage | "outings";

/**
 * The pages of the «Outings» mode: Feed, Today, Outings, Explore, Profile
 * (the user's choice of 2026-11-28, ADR-0421). Unlike the gym and the ski
 * modes, «Explore» stays; «Feed» first and «Profile» last as in every mode.
 * «Today» is the page «choose» of the app, as in the other modes.
 * «Messages» opens from its button in the header.
 */
export const OUTINGS_PAGES: readonly ModeBarPage[] = [
  "feed",
  "choose",
  "outings",
  "explore",
  "profile",
];

/** The pages of the bar of a mode App.tsx draws. */
function screenPagesOf(mode: Exclude<AppMode, "outings">): readonly BarPage[] {
  switch (mode) {
    case "ski":
      return SKI_PAGES;
    case "training":
      return TRAINING_PAGES;
    default:
      return APP_PAGES;
  }
}

/** The pages of the tab bar in `mode`. */
export function pagesOfMode(mode: AppMode): readonly ModeBarPage[] {
  return mode === "outings" ? OUTINGS_PAGES : screenPagesOf(mode);
}

/**
 * The pages of the tab bar for `sport`, as App.tsx's screens. No sport is
 * in the «Outings» mode while OUTINGS_ON is off: until the pull request of
 * App.tsx turns it on and names its page, the app's bar stands for it.
 */
export function barPagesOf(sport: Sport): readonly BarPage[] {
  const mode = modeOf(sport);
  return mode === "outings" ? APP_PAGES : screenPagesOf(mode);
}

/** The pages only a mode has: what the app has no more when it leaves it. */
const OWN_PAGES: Readonly<Record<AppMode, readonly string[]>> = {
  app: [],
  ski: ["skiDays", "skiResorts"],
  training: ["trainingWorkouts", "trainingFood"],
  outings: ["outings"],
};

/**
 * Where the app goes when the mode changes under it: entering a mode opens
 * «Today»; going back to the app as always, a page it has no more («Days»,
 * «Resorts», «Workouts», «Food», «Outings») goes to «Draw». Any other page
 * stays where it is. Null: nothing to do.
 */
export function pageAfterModeChange(
  page: string,
  was: AppMode,
  is: AppMode,
): BarPage | null {
  if (was === is) {
    return null;
  }
  if (is !== "app") {
    return page === "choose" ? null : "choose";
  }
  return OWN_PAGES[was].includes(page) ? "choose" : null;
}

/** The pages each mode draws itself; «Feed» and «Profile» are the app's. */
export type ModePages<P> = {
  ski: { choose: P; skiDays: P; skiResorts: P };
  /** «Food» only where the bar has it (`NUTRITION_ON`). */
  training: { choose: P; trainingWorkouts: P; trainingFood?: P };
  /** «Today» and «Outings» (TASK-526): given by App.tsx with OUTINGS_ON. */
  outings?: { choose: P; outings: P };
};

/**
 * The pages of the tab bar for `sport`, built from the app's own five (in
 * APP_PAGES' order) and the mode's own. In a mode the others («Feed» and
 * «Profile») are the app's as they are.
 */
export function shellPagesOf<P>(
  sport: Sport,
  appPages: readonly P[],
  own: ModePages<P>,
  outingsOn: boolean = OUTINGS_ON,
): readonly P[] {
  const mode = modeOf(sport, outingsOn);
  const mine: Partial<Record<ModeBarPage, P>> | undefined =
    mode === "app" ? undefined : own[mode];
  if (mine === undefined) {
    // The app as always, or a mode whose pages App.tsx does not give yet.
    return appPages;
  }
  // A page the mode does not draw is one of the app's (APP_PAGES).
  const appPage = (page: ModeBarPage): P =>
    appPages[(APP_PAGES as readonly ModeBarPage[]).indexOf(page)];
  return pagesOfMode(mode).map((page) => mine[page] ?? appPage(page));
}
