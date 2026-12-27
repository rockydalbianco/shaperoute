import {
  ACTIVITIES,
  INDOOR_COURT_READ,
  PHOTOS_SOURCE,
  PLANS_READ,
  PREVENTION_READ,
  READS_COURT_BADGES,
  READS_COURT_HEAT,
  READS_GOLF_BADGES,
  READS_PHOTO_URLS,
  RECIPES_READ,
  ROUTINES_READ,
  RUN_ACTIVITIES,
  SLEEP_SOURCE,
} from "@shaperoute/shared-types";

import { GOLF_ON } from "../golf/golfOn";
import { sleepPostsOn } from "../health/sleepModules";
import { COURT_MATCHES_ON } from "../match/courtOn";
import { USER_RECIPES_ON } from "../nutrition/userRecipes/userRecipesOn";
import { ROUTES_ONLY } from "../routesOnly/routesOnly";

/**
 * What this app can show, said to the API in every request of an account
 * (TASK-387, ADR-0328, docs/API.md): the kinds it reads besides running,
 * cycling and paddling. The API leaves out of every list what a request
 * does not say, so an app without the header (one of before) never
 * receives a walk or a day on the snow.
 */
export const READS_HEADER = "X-MuW-Reads";

/** What every app has always read: the API sends them without the header. */
export const OLD_APP_ACTIVITIES: readonly string[] = ["running", "cycling", "paddling"];

/** A run or a post without a track (TASK-385 B0): a workout at the gym,
 * shown with its numbers in place of the line. */
export const TRACKLESS = "trackless";

/** A swim in a pool (TASK-400 part B, ADR-0334): a swim without a track,
 * its pool and lengths in place of the line. */
export const POOL = "pool";

/** A match indoors (TASK-552 part B6, ADR-0436): football or five-a-side
 * without a track, its metres estimated from the steps. */
export const INDOOR = "indoor";

/**
 * Every activity a run of this app may be (RUN_ACTIVITIES) but those of
 * before, `trackless`: the Feed, the profiles, the search and the drawing
 * show a post without a line since TASK-385 B0; and `pool`: «My
 * activities» shows a swim in a pool since TASK-400 B; and `indoor`:
 * «My activities» and «Matches» show a match indoors since TASK-552 part
 * B6b; and `photos`: the
 * Feed, the profiles and the post show a post of photos only, a drawing
 * without a run, since TASK-312 part C; and `plans`: the Feed shows a gym
 * plan posted, a drawing without a run, since TASK-485 part B (ADR-0394);
 * and `routines`: the Feed shows a stretching routine posted, a drawing
 * without a run, since TASK-466 part EB (ADR-0378); and `prevention`: the
 * Feed, the profiles and the post show a «Prevention» routine done, a
 * drawing without a run, since TASK-634 part D (ADR-0481), whether the
 * section itself is on or not.
 */
export const READS: readonly string[] = [
  ...RUN_ACTIVITIES.filter((activity) => !OLD_APP_ACTIVITIES.includes(activity)),
  TRACKLESS,
  POOL,
  INDOOR,
  PHOTOS_SOURCE,
  PLANS_READ,
  ROUTINES_READ,
  PREVENTION_READ,
];

/**
 * READS and, while the sleep is on (TASK-467 part E), `sleep`: the Feed,
 * the profiles and the post show the post of a night, a drawing without a
 * run. Off, as in every build until part C, the app says what it said
 * before and never receives one.
 *
 * And, while the users' recipes are on (TASK-564 part C1, ADR-0442),
 * `recipes`: the section of «Nutrition», the Feed and the profiles show a
 * recipe a member published, a drawing without a run. Off, as in every
 * build until part E, the app never says it and never receives one.
 *
 * And, while the court matches are on (TASK-552 part D1b-A), `indoor_court`:
 * «My activities» and «Matches» show a match of basketball, tennis or
 * padel indoors. Off, the app never receives one.
 */
export function reads(): readonly string[] {
  const more = [
    ...(sleepPostsOn() ? [SLEEP_SOURCE] : []),
    ...(COURT_MATCHES_ON ? [INDOOR_COURT_READ] : []),
    ...(USER_RECIPES_ON ? [RECIPES_READ] : []),
  ];
  return more.length === 0 ? READS : [...READS, ...more];
}

/**
 * What the app says besides the kinds of a post: `photo_urls` (TASK-556,
 * ADR-0440), the members' pictures as addresses in every list of people,
 * the bell, the mail, the groups, the lives, yoga and the profile, since
 * every screen of them reads `photo_url` (parts D1a, D1b). Not a kind: not
 * among READS, which the API's list of kinds matches (reads.json). An API
 * of before leaves it out as every value it does not know.
 */
export const SAYS: readonly string[] = [READS_PHOTO_URLS];

/**
 * SAYS and, while the matches of basketball, tennis and padel are on
 * (`COURT_MATCHES_ON`, TASK-552 part G4), `court_badges`: the profile then
 * gives their badges, the matches of the five sports counted, and to its
 * owner the sports of its matches. Off, the app says what it said before
 * and the profile answers as before. And, while golf is on (`GOLF_ON`,
 * TASK-552 part G5), `golf_badges`: the badges of golf, a round counted as
 * a match and `golf` among the owner's sports. And with the court
 * matches on, last and as its own argument, `court_heat` (part J3): the
 * court and heat map kept with a match of basketball or tennis come
 * back, for its «Match» page.
 */
export function says(
  courtOn: boolean = COURT_MATCHES_ON,
  golfOn: boolean = GOLF_ON,
  courtHeatOn: boolean = courtOn,
): readonly string[] {
  return [
    ...SAYS,
    ...(courtOn ? [READS_COURT_BADGES] : []),
    ...(golfOn ? [READS_GOLF_BADGES] : []),
    ...(courtHeatOn ? [READS_COURT_HEAT] : []),
  ];
}

/**
 * What MuW for routes only reads (`ROUTES_ONLY`): the activities a route is
 * drawn for, and a run without a track (indoors). Not the other sports, nor
 * a swim in a pool, photos, plans, routines, recipes: the API leaves them
 * out of the Feed, the profiles, the search and the bell. They stay there,
 * for the apps that read them.
 */
export const ROUTE_READS: readonly string[] = [
  ...ACTIVITIES.filter((activity) => !OLD_APP_ACTIVITIES.includes(activity)),
  TRACKLESS,
];

/**
 * What is asked whole in MuW for routes only too, whatever its sport: one's
 * own activities, their calendar and which of them are published, so nobody
 * takes a public one for private; and one post or one group outing opened by
 * itself, from a push, a link or the bell, so it can be read, answered,
 * made private or cancelled. Only the lists leave the other sports out, and
 * a chat shows whole the posts somebody chose to send in it.
 */
const WHOLE = [
  /^\/me\/activit/,
  /^\/me\/drawings/,
  /^\/drawings\/[^/?]/,
  /^\/group-runs\/[^/?]/,
  // The outings of a group and of a profile: the coming ones of another sport
  // one goes to are kept (`shownOutings`), so they can be called off.
  /^\/groups\/[^/?]+\/outings(\?|$)/,
  /^\/users\/[^/?]+\/group-runs(\?|$)/,
];

function isWhole(path: string): boolean {
  return WHOLE.some((one) => one.test(path));
}

/** The header of everything the app can show, for `otherPosts` (drawings.ts). */
export function readsEverything(): Record<string, string> {
  return { [READS_HEADER]: [...reads(), ...says()].join(",") };
}

/** The header, for `ask` (accounts.ts), for a request to `path`. */
export function readsHeaders(
  path = "",
  routesOnly: boolean = ROUTES_ONLY,
): Record<string, string> {
  const read = routesOnly && !isWhole(path) ? ROUTE_READS : reads();
  return { [READS_HEADER]: [...read, ...says()].join(",") };
}

/**
 * The header of the calls that read something more than a kind of run: the
 * messages say `post` (TASK-455, ADR-0382), which only they receive. It is
 * not among READS: the API reads it in its messages alone, and an API of
 * before leaves it out as every value it does not know.
 */
export function readsHeadersWith(...more: string[]): Record<string, string> {
  return { [READS_HEADER]: [...reads(), ...says(), ...more].join(",") };
}
