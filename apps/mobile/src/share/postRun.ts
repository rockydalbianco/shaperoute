import type {
  Activity,
  LatLon,
  MatchPost,
  PostFlightNumbers,
  RunActivity,
} from "@shaperoute/shared-types";

import { whereAndWhat } from "../activities/activityText";
import { type FlightFix, keptFlight } from "../air/flightArchive";
import { postFlightNumbersOf } from "../air/postFlightNumbers";
import { isTrackless, routeActivity } from "../activities/snow";
import {
  type ActivityDetail,
  isImported,
  type RunPost,
  type RunPostRequest,
} from "../api/activities";
import { turnOf } from "../explore/recommendedRoutes";
import { t } from "../i18n";
import { clockLabel } from "../navigation/freeRun";
import { isPaddle, paddlePaceLabel } from "../navigation/paddle";
import { climbM } from "../navigation/runMetrics";
import { isSwim, swimPaceLabel } from "../navigation/swim";
import { durationMs, type Track } from "../navigation/trackRecorder";
import { drawsRoute, mayBePosted } from "../routesOnly/routePosts";
import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import { FEET_PER_METRE, paceLabel, runDistanceLabel } from "../units/format";
import { appUnits, type Units } from "../units/units";

/**
 * A run as its post shows it (TASK-231, ADR-0194): the picture to share on
 * Instagram and the text that goes with it to Strava. Made from the end of
 * a run or from a run of «My activities».
 */
export type PostRun = {
  /** The saved run's key, for Strava; null before «Save». */
  key: string | null;
  /** The drawing it was shared from in the Feed (TASK-400 part C): a swim
   * in a pool reads its lengths by it. Absent elsewhere. */
  drawingId?: string;
  /** The title over the drawing; null shows none. */
  title: string | null;
  /** When the run began, as the API writes a moment: the post writes its
   * day under the title (TASK-450). Absent, no day. */
  startedAt?: string;
  /** What was run, whole: the post draws all of it (ADR-0330). */
  track: LatLon[];
  distanceM: number;
  /** The time of the run, its pauses left out. */
  durationMs: number;
  /** The metres climbed (TASK-529): the API's for a saved run, the fixes'
   * heights for one that just ended. Absent or null: the phone gave no
   * heights, and the post offers no climb. */
  climbM?: number | null;
  /** What the run was, when the post knows: on the water its pace is of
   * 500 m (TASK-251). Absent, a run's. */
  activity?: RunActivity;
  /** How far the route's shape is turned (TASK-232): the drawing on the
   * post is turned back, so it reads upright. Absent, north up. */
  rotationDeg?: number;
  /** Its post as last shared, kept by the API (TASK-258): «Share» opens it
   * as it was. Absent or null: none, or a run not saved yet. */
  post?: RunPost | null;
  /** A run from a file of another app (TASK-546): the form of its post,
   * opened from the editor, offers it no monthly challenge. Absent, not. */
  imported?: boolean;
  /** False: the Feed of MuW for routes only does not show it, so the editor
   * has no «Post to Feed». Absent, it may be posted. */
  mayPost?: false;
  /** False: it followed no route, so as another sport than a run the Feed
   * of MuW for routes only does not show it (`DrawingForm`). */
  drawn?: false;
  /** A football or five-a-side match, as its post's card shows it
   * (TASK-552 part G2): the picture is that card alone. Absent, from the
   * Feed it is asked by `drawingId`; else the poster. */
  match?: MatchPost;
};

/** The turn of a route as the post keeps it: only when it is turned. */
function turned(route: { rotation_deg?: number | null }): { rotationDeg?: number } {
  const turn = turnOf(route).rotation_deg;
  return turn === undefined ? {} : { rotationDeg: turn };
}

/** A run of «My activities» as its post shows it: the title of its post,
 * the one written in «Edit post», when it has one (TASK-450); else what its
 * route draws, or where it was and what it drew; its sport, when the API
 * says it (TASK-251). */
export function postOfActivity(
  activity: ActivityDetail,
  postTitle: string | null = null,
): PostRun {
  const written = postTitle === null || postTitle.trim() === "" ? null : postTitle;
  return {
    key: activity.id,
    title:
      written ?? activity.title ?? whereAndWhat(activity, activity.points !== null),
    startedAt: activity.started_at,
    track: activity.track,
    distanceM: activity.distance_m,
    durationMs: activity.duration_s * 1000,
    climbM: activity.climb_m ?? null,
    ...(activity.activity === undefined ? {} : { activity: activity.activity }),
    ...turned(activity),
    post: activity.post ?? null,
    ...(isImported(activity) ? { imported: true } : {}),
    ...(mayBePosted(activity) ? {} : { mayPost: false }),
    ...(ROUTES_ONLY && !drawsRoute({ ...activity, route_title: activity.title })
      ? { drawn: false }
      : {}),
  };
}

/**
 * The post as the API keeps it (TASK-258): what is on the picture now, the
 * results in the post's order. `emoji` are the stickers without their ids.
 */
export function postRequestOf(
  run: PostRun,
  shown: readonly PostResult[],
  emoji: RunPostRequest["emoji"],
  flightOf: (key: string) => FlightFix[] | null = keptFlight,
): RunPostRequest {
  const numbers = flightNumbersOf(run, flightOf);
  return {
    title: run.title,
    results: POST_RESULTS.filter((result) => shown.includes(result)),
    emoji,
    ...(numbers === null ? {} : { flight_numbers: numbers }),
  };
}

/**
 * A paragliding flight's numbers for its post (TASK-479 part F4b, ADR-0388
 * addition F): from the flight kept whole on this phone under the run's
 * key, so the Feed shows its XC score, highest point, best climb and vario.
 * Null for any other sport, a run not saved yet, or a flight this phone
 * does not keep (one recorded on another phone): its post as before.
 */
function flightNumbersOf(
  run: PostRun,
  flightOf: (key: string) => FlightFix[] | null,
): PostFlightNumbers | null {
  if (run.activity !== "paragliding" || run.key === null) {
    return null;
  }
  const fixes = flightOf(run.key);
  return fixes === null ? null : postFlightNumbersOf(fixes);
}

/** A run that just ended, before «Save»: no title yet, its day from its
 * first fix. `activity` is its route's, when it followed one, and
 * `rotationDeg` how far the route's shape is turned. */
export function postOfTrack(
  track: Track,
  activity?: Activity,
  rotationDeg?: number,
): PostRun {
  return {
    key: null,
    title: null,
    ...(track.fixes.length === 0
      ? {}
      : { startedAt: new Date(track.fixes[0].timeMs).toISOString() }),
    track: track.fixes.map((fix) => fix.point),
    distanceM: track.distanceM,
    durationMs: durationMs(track),
    climbM: climbM(track),
    ...(activity === undefined ? {} : { activity }),
    ...turned({ rotation_deg: rotationDeg }),
  };
}

/** A number of the run the post can show, each one on or off. Never its
 * score: the post has none (TASK-241, the user's choice). The climb since
 * TASK-529 (ADR-0425), only on a run that has one. */
export type PostResult = "distance" | "time" | "pace" | "climb";

/** In the order the post shows them. */
export const POST_RESULTS: readonly PostResult[] = [
  "distance",
  "time",
  "pace",
  "climb",
];

/** «↑ 120 m», «↑ 394 ft»: the metres climbed, in the app's units. */
export function climbLabel(metres: number, units: Units = appUnits()): string {
  return units === "mi"
    ? `↑ ${Math.round(metres * FEET_PER_METRE)} ft`
    : `↑ ${Math.round(metres)} m`;
}

/** The name of a result, as the post writes it over its number. */
export function resultName(result: PostResult): string {
  switch (result) {
    case "distance":
      return t("Distance");
    case "time":
      return t("Time");
    case "pace":
      return t("Pace");
    case "climb":
      return t("Climb");
  }
}

/** The number of `result` for `run`, as runners read it, in the app's units
 * (TASK-182: "3.23 mi", "8:43 /mi"); null when the run has none (too short
 * for a pace). On the water the pace is a paddler's, "5:00 /500 m", with
 * miles too (TASK-251). */
export function resultValue(run: PostRun, result: PostResult): string | null {
  switch (result) {
    case "distance":
      // A workout at the gym has none (TASK-385 B0).
      return isTrackless(run.activity) ? null : runDistanceLabel(run.distanceM);
    case "time":
      return clockLabel(run.durationMs);
    case "pace":
      if (isSwim(run.activity)) {
        // A swimmer's pace, of 100 m (TASK-323 D).
        return swimPaceLabel(run.distanceM, run.durationMs);
      }
      return isPaddle(routeActivity(run.activity))
        ? paddlePaceLabel(run.distanceM, run.durationMs)
        : paceLabel(run.distanceM, run.durationMs);
    case "climb":
      // Only a climb the phone measured, of a metre at least: a flat run
      // and one without heights show none (TASK-529, the user's choice).
      return isTrackless(run.activity) ||
        run.climbM === undefined ||
        run.climbM === null ||
        Math.round(run.climbM) < 1
        ? null
        : climbLabel(run.climbM);
  }
}

/** The results `run` has, of all the post can show. */
export function resultsOf(run: PostRun): PostResult[] {
  return POST_RESULTS.filter((result) => resultValue(run, result) !== null);
}

/**
 * The text that goes with the post to Strava: the emoji, then the results
 * shown, as in «🔥❤️ 5.20 km · 28:10 · 5:25 /km». The API puts
 * «Drawn with Sgrava» under it. Null when there is nothing to say.
 */
export function postCaption(
  run: PostRun,
  shown: readonly PostResult[],
  emoji: readonly string[],
): string | null {
  const numbers = POST_RESULTS.filter((result) => shown.includes(result))
    .map((result) => resultValue(run, result))
    .filter((part): part is string => part !== null)
    .join(" · ");
  const caption = [emoji.join(""), numbers].filter((part) => part !== "").join(" ");
  return caption === "" ? null : caption;
}

/**
 * The line the post draws: the whole track, start and end too, as the
 * drawing others see (ADR-0330). Empty with fewer than two fixes: the post
 * then shows its numbers alone.
 */
export function postLine(track: readonly LatLon[]): LatLon[] {
  return track.length > 1 ? [...track] : [];
}
