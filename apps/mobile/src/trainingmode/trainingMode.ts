import { MATCHES_ON } from "../match/matchesOn";
import { isGolfRound } from "../golf/golfMode";
import { isMatchesModeSport } from "../match/courtSport";
import { PILATES_ON } from "../pilates/pilatesOn";
import type { Sport } from "../settings/sport";
import {
  APP_PAGES,
  type BarPage as SkiBarPage,
  isSkiMode,
  SKI_PAGES,
} from "../skimode/skiMode";
import { outingActivityOf } from "../sportmode/sportMode";
import { STRETCH_MODE_ON } from "../sportmode/stretchModeOn";
import { SPOTS_ON } from "../spots/spotsOn";
import { isWaterSport } from "../water/waterSport";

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
 * outings.
 */
export function isOutingsMode(sport: Sport): boolean {
  return outingActivityOf(sport) !== null;
}

/**
 * The Yoga mode (TASK-531 part B3, ADR-0426): with «Yoga» chosen MuW is an
 * app for yoga, on the shell of the «Outings» mode.
 */
export function isYogaMode(sport: Sport): boolean {
  return sport === "yoga";
}

/**
 * The paragliding mode (TASK-526 part C, ADR-0421): «Today» with the
 * flight page, «Takeoffs» the map of takeoffs as a tab.
 */
export function isFlightMode(sport: Sport): boolean {
  return sport === "paragliding";
}

/**
 * The Stretching mode (TASK-526 part B, ADR-0421): «Today» with the routine
 * of the moment and «My routines», «Routines» with every category. Only
 * while `stretchModeOn` (STRETCH_MODE_ON, off until part B3). Stretching
 * stays a sport like the others for everything else (recording, Feed,
 * profile: the user's choice of 2026-11-22).
 */
export function isStretchMode(
  sport: Sport,
  stretchModeOn: boolean = STRETCH_MODE_ON,
): boolean {
  return stretchModeOn && sport === "stretch";
}

/**
 * The Pilates mode (TASK-676 part D2, ADR-0492): «Today» with a session for
 * the day, «Sessions» with those for the tools one has. Only while
 * `pilatesOn` (PILATES_ON, off until part E).
 */
export function isPilatesMode(sport: Sport, pilatesOn: boolean = PILATES_ON): boolean {
  return pilatesOn && sport === "pilates";
}

/**
 * The mode of football and five-a-side (TASK-552 part B4b, ADR-0436):
 * «Today» with «Record your match», «Matches» with the season. Only while
 * `matchesOn` (MATCHES_ON, off until parts B, C, D and H together).
 */
export function isMatchesMode(sport: Sport, matchesOn: boolean = MATCHES_ON): boolean {
  // Basketball, tennis and padel too while their matches are on (parts
  // D2b, H2b, match/courtOn.ts), and golf while its rounds are (part C4,
  // golf/golfOn.ts).
  return matchesOn && (isMatchesModeSport(sport) || isGolfRound(sport));
}

/** The ways the app can be: as always, for skiing, for training, for the
 * outings of a sport without «Draw», for the outings on the water, for
 * flying, for yoga, for the matches of football and five-a-side, for
 * stretching, for pilates. */
export type AppMode =
  | "app"
  | "ski"
  | "training"
  | "outings"
  | "water"
  | "flight"
  | "yoga"
  | "matches"
  | "stretch"
  | "pilates";

/**
 * The four sports on the water (TASK-533 part C, ADR-0428): in the «Outings»
 * mode as the others, with a bar of their own (WATER_PAGES). A mode of their
 * own for the app, so going from mountaineering's «Outings» to sailing,
 * whose bar has no «Outings», is a change of mode and opens «Today».
 */
function isWaterOutings(sport: Sport): boolean {
  const activity = outingActivityOf(sport);
  return activity !== null && isWaterSport(activity);
}

export function modeOf(
  sport: Sport,
  matchesOn: boolean = MATCHES_ON,
  stretchModeOn: boolean = STRETCH_MODE_ON,
  pilatesOn: boolean = PILATES_ON,
): AppMode {
  if (isSkiMode(sport)) {
    return "ski";
  }
  if (isTrainingMode(sport)) {
    return "training";
  }
  if (isYogaMode(sport)) {
    return "yoga";
  }
  if (isStretchMode(sport, stretchModeOn)) {
    return "stretch";
  }
  if (isPilatesMode(sport, pilatesOn)) {
    return "pilates";
  }
  if (isFlightMode(sport)) {
    return "flight";
  }
  if (isMatchesMode(sport, matchesOn)) {
    return "matches";
  }
  if (!isOutingsMode(sport)) {
    return "app";
  }
  return isWaterOutings(sport) ? "water" : "outings";
}

/** A page of the tab bar, as the app names its screens. */
export type BarPage =
  | SkiBarPage
  | "trainingWorkouts"
  | "trainingFood"
  | "outings"
  | "takeoffs"
  | "waterSpots"
  | "yogaPractice"
  | "matches"
  | "stretchRoutines"
  | "pilatesSessions";

/**
 * The pages of the training mode: Feed, Today, Workouts, Food, Profile. As
 * in every mode, «Feed» stays first and «Profile» last, the mode's own
 * pages in between (the user's choice of 2026-11-24, part E). «Today» is
 * the page «choose» of the app, as in the ski mode: every way back to
 * «Draw» (the end of a workout, «Discard») lands on it. «Messages» has no
 * tab here: it opens from its button in the header. «Food» is the
 * «Nutrition» page of TASK-489 (part D).
 */
export const TRAINING_PAGES: readonly BarPage[] = [
  "feed",
  "choose",
  "trainingWorkouts",
  "trainingFood",
  "profile",
];

/**
 * The pages of the «Outings» mode: Feed, Today, Outings, Explore, Profile
 * (the user's choice of 2026-11-28, ADR-0421). Unlike the gym and the ski
 * modes, «Explore» stays; «Feed» first and «Profile» last as in every mode.
 * «Today» is the page «choose» of the app, as in the other modes.
 * «Messages» opens from its button in the header.
 */
export const OUTINGS_PAGES: readonly BarPage[] = [
  "feed",
  "choose",
  "outings",
  "explore",
  "profile",
];

/**
 * The pages of the «Outings» mode for the four sports on the water
 * (TASK-533 part C, ADR-0428): Feed, Today, Spots, Explore, Profile.
 * «Spots» (part E) is the map of spots, only while `spotsOn` (SPOTS_ON);
 * without it no tab in its place (the user's choice of 2026-12-04). No
 * «Outings»: «Today» has the month and the bests.
 */
export function waterPagesOf(spotsOn: boolean): readonly BarPage[] {
  return spotsOn
    ? ["feed", "choose", "waterSpots", "explore", "profile"]
    : ["feed", "choose", "explore", "profile"];
}

export const WATER_PAGES: readonly BarPage[] = waterPagesOf(SPOTS_ON);

/**
 * The pages of the paragliding mode: Feed, Today, Takeoffs, Explore,
 * Profile (the user's choices of 2026-11-28 and 2026-11-29, ADR-0421).
 * «Today» is the page «choose» of the app, as in the other modes;
 * «Takeoffs» the map of takeoffs (TASK-493) over the whole page.
 */
export const FLIGHT_PAGES: readonly BarPage[] = [
  "feed",
  "choose",
  "takeoffs",
  "explore",
  "profile",
];

/**
 * The pages of the Yoga mode: Feed, Today, Practice, Explore, Profile (the
 * user's choice of 2026-12-02, ADR-0426), as the «Outings» mode's. The
 * courses have no tab: they are inside «Practice».
 */
export const YOGA_PAGES: readonly BarPage[] = [
  "feed",
  "choose",
  "yogaPractice",
  "explore",
  "profile",
];

/**
 * The pages of the football and five-a-side mode: Feed, Today, Matches,
 * Explore, Profile (TASK-552 part B4, ADR-0436), as the «Outings» mode's.
 */
export const MATCHES_PAGES: readonly BarPage[] = [
  "feed",
  "choose",
  "matches",
  "explore",
  "profile",
];

/**
 * The pages of the Stretching mode: Feed, Today, Routines, Explore, Profile
 * (the user's choices of 2026-11-28 and 2026-11-29, ADR-0421), as the
 * «Outings» mode's. «Today» is the page «choose» of the app, as in the
 * other modes; «Routines» every category of the stretching home.
 */
export const STRETCH_PAGES: readonly BarPage[] = [
  "feed",
  "choose",
  "stretchRoutines",
  "explore",
  "profile",
];

/**
 * The pages of the Pilates mode: Feed, Today, Sessions, Explore, Profile
 * (TASK-676 part D2, ADR-0492), as the «Outings» mode's.
 */
export const PILATES_PAGES: readonly BarPage[] = [
  "feed",
  "choose",
  "pilatesSessions",
  "explore",
  "profile",
];

/** The pages of the tab bar in `mode`. */
export function pagesOfMode(mode: AppMode): readonly BarPage[] {
  switch (mode) {
    case "ski":
      return SKI_PAGES;
    case "training":
      return TRAINING_PAGES;
    case "outings":
      return OUTINGS_PAGES;
    case "water":
      return WATER_PAGES;
    case "flight":
      return FLIGHT_PAGES;
    case "yoga":
      return YOGA_PAGES;
    case "matches":
      return MATCHES_PAGES;
    case "stretch":
      return STRETCH_PAGES;
    case "pilates":
      return PILATES_PAGES;
    default:
      return APP_PAGES;
  }
}

/** The pages of the tab bar for `sport`. */
export function barPagesOf(sport: Sport): readonly BarPage[] {
  return pagesOfMode(modeOf(sport));
}

/** The pages only a mode has: what the app has no more when it leaves it. */
const OWN_PAGES: Readonly<Record<AppMode, readonly string[]>> = {
  app: [],
  ski: ["skiDays", "skiResorts"],
  training: ["trainingWorkouts", "trainingFood"],
  outings: ["outings"],
  water: ["waterSpots"],
  flight: ["takeoffs"],
  yoga: ["yogaPractice"],
  matches: ["matches"],
  stretch: ["stretchRoutines"],
  pilates: ["pilatesSessions"],
};

/**
 * Where the app goes when the mode changes under it: entering a mode opens
 * «Today»; going back to the app as always, a page it has no more («Days»,
 * «Resorts», «Workouts», «Food», «Outings», «Spots», «Takeoffs»,
 * «Practice», «Matches», «Routines», «Sessions») goes to «Draw». Any other
 * page stays where it is. Null: nothing to do.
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
  /** «Food» (TASK-490 part D): without it the bar keeps the app's page. */
  training: { choose: P; trainingWorkouts: P; trainingFood?: P };
  /** «Today» and «Outings» (TASK-526): given by App.tsx.
   * On the water (TASK-533 part C) its «Today», and «Spots» (part E) with
   * SPOTS_ON. */
  outings?: { choose: P; outings: P; waterSpots?: P };
  /** «Today» and «Takeoffs» (TASK-526 part C): given by App.tsx. */
  flight?: { choose: P; takeoffs: P };
  /** «Today» and «Practice» (TASK-531): given by App.tsx. */
  yoga?: { choose: P; yogaPractice: P };
  /** «Today» and «Matches» (TASK-552 part B4b): given by App.tsx with
   * MATCHES_ON. */
  matches?: { choose: P; matches: P };
  /** «Today» and «Routines» (TASK-526 part B): given by App.tsx with
   * STRETCH_MODE_ON. */
  stretch?: { choose: P; stretchRoutines: P };
  /** «Today» and «Sessions» (TASK-676 part D2): given by App.tsx with
   * PILATES_ON. */
  pilates?: { choose: P; pilatesSessions: P };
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
  matchesOn: boolean = MATCHES_ON,
  stretchModeOn: boolean = STRETCH_MODE_ON,
  pilatesOn: boolean = PILATES_ON,
): readonly P[] {
  const mode = modeOf(sport, matchesOn, stretchModeOn, pilatesOn);
  // On the water «Today» is the «Outings» mode's (sportmode/OutingsToday).
  const mine: Partial<Record<BarPage, P>> | undefined =
    mode === "app" ? undefined : own[mode === "water" ? "outings" : mode];
  if (mine === undefined) {
    // The app as always, or a mode whose pages App.tsx does not give yet.
    return appPages;
  }
  // A page the mode does not draw is one of the app's (APP_PAGES).
  const appPage = (page: BarPage): P =>
    appPages[(APP_PAGES as readonly BarPage[]).indexOf(page)];
  return pagesOfMode(mode).map((page) => mine[page] ?? appPage(page));
}
