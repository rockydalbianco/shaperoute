/**
 * The address of each screen in the browser (TASK-594, ADR-0460).
 *
 * On the phone a screen has no address: the app remembers where it is. In a
 * browser every page has one, and three things lean on it: the «back»
 * button, a bookmark, a link sent to someone. So each screen of the app
 * (`Screen` in App.tsx) gets a path here, in English as the tabs are (the
 * user's choice of 2026-12-08), and a path read from the address bar gives
 * a screen back.
 *
 * Nothing in the app reads this yet: the frame that follows the address bar
 * comes with the part that compiles the app for the web.
 */

/** The screen a visitor lands on: the first tab. */
export const HOME = "feed";

/**
 * The path of each screen that has one. A mode's pages lie under the mode's
 * name, so that a path says where it belongs.
 */
export const ADDRESSES = {
  feed: "/feed",
  choose: "/draw",
  map: "/draw/route",
  canvas: "/draw/canvas",
  pickStart: "/draw/start",
  messages: "/messages",
  explore: "/explore",
  profile: "/profile",
  play: "/play",
  skiDays: "/ski/days",
  skiResorts: "/ski/resorts",
  trainingWorkouts: "/training/workouts",
  trainingFood: "/training/food",
  outings: "/outings",
  takeoffs: "/paragliding/takeoffs",
  waterSpots: "/water/spots",
  yogaPractice: "/yoga/practice",
  matches: "/matches",
  stretchRoutines: "/stretching/routines",
  pilatesSessions: "/pilates/sessions",
} as const;

export type AddressedScreen = keyof typeof ADDRESSES;

/**
 * The screens without an address: recording an activity live and its end.
 * The browser does not have them (`hiddenOnWeb`), so no path leads there.
 */
export const NO_ADDRESS = ["navigate", "run", "finish", "runFinish"] as const;

/**
 * The screens that show something chosen a moment before: a route just
 * drawn, a start being picked. Opened cold, from a bookmark or a link, they
 * have nothing to show: the visitor gets the screen they are reached from.
 */
export const NEEDS_BEFORE: Partial<Record<AddressedScreen, AddressedScreen>> = {
  map: "choose",
  canvas: "choose",
  pickStart: "choose",
};

function isAddressed(screen: string): screen is AddressedScreen {
  return Object.prototype.hasOwnProperty.call(ADDRESSES, screen);
}

/** The path of a screen, or null for one the browser has no address for. */
export function addressOf(screen: string): string | null {
  return isAddressed(screen) ? ADDRESSES[screen] : null;
}

/**
 * A path as the table writes it: no query, no fragment, no slash at the
 * end, small letters. «/Feed/?from=mail#top» is «/feed».
 */
export function plainPath(path: string): string {
  const bare = path.split(/[?#]/)[0].trim().toLowerCase();
  const slashed = bare.startsWith("/") ? bare : `/${bare}`;
  const trimmed = slashed.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed.replace(/\/{2,}/g, "/");
}

export type Landing = {
  /** The screen to show. */
  screen: AddressedScreen;
  /** The path to write in the address bar: the screen's own, so that a
   * path written another way, or one that led elsewhere, is put right. */
  path: string;
  /** False when the path is no screen's: the visitor is brought home, and
   * the frame may say that the page was not found. */
  known: boolean;
};

/**
 * The screen a path opens, cold: from the address bar, a bookmark, a link.
 * The site's root is home. A screen that needs what came before gives way
 * to the one it is reached from.
 */
export function landingAt(path: string): Landing {
  const plain = plainPath(path);
  if (plain === "/") {
    return { screen: HOME, path: ADDRESSES[HOME], known: true };
  }
  const found = (Object.keys(ADDRESSES) as AddressedScreen[]).find(
    (screen) => ADDRESSES[screen] === plain,
  );
  if (found === undefined) {
    return { screen: HOME, path: ADDRESSES[HOME], known: false };
  }
  const screen = NEEDS_BEFORE[found] ?? found;
  return { screen, path: ADDRESSES[screen], known: true };
}

/**
 * The path to add to the browser's history when the app goes from one
 * screen to another, so that «back» returns; null when nothing is to add:
 * the screen is the same, or has no address, or has the address already
 * shown. Within a visit a screen that needs what came before still has it,
 * so it gets its entry like any other.
 */
export function pathToPush(from: string, to: string): string | null {
  const path = addressOf(to);
  if (path === null || path === addressOf(from)) {
    return null;
  }
  return path;
}
