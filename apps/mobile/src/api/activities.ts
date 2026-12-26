import {
  type ActivityFlight,
  type LatLon,
  type PostFlightNumbers,
  type RunActivity,
  type RunSource,
  TRACKLESS_ACTIVITIES,
  type TrackFix,
  type Walk,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";
import { isFiniteNumber, isNullable, isRecord } from "./guards";

/**
 * The runs an account recorded (TASK-172): GET, PUT and DELETE
 * /me/activities, all with the session token (docs/API.md, «My
 * activities»). The bodies are packages/shared-types/fixtures/
 * activities.json, activity.json and activity-request.json, and since
 * TASK-200 activity-pauses.json; the types live here, like `Favorite`.
 */

/** One run of the list, with a light preview of its lines. */
export type Activity = {
  /** The key the app made from the run's track (activityKey). */
  id: string;
  /** When the run began, as the API writes a moment: read on the phone's
   * clock. */
  started_at: string;
  /** The town the run starts from, when the API found it. */
  place: string | null;
  shape: string | null;
  word: string | null;
  style: string | null;
  /** What the route draws when neither a shape nor a word says it. */
  title: string | null;
  /** Metres and seconds of the run, pauses left out; counted by the API. */
  distance_m: number;
  duration_s: number;
  /** From 0 to 100; null without a route, or for a run too short to judge. */
  score: number | null;
  fidelity: number | null;
  /** What the run was (TASK-251): on the water its pace is a paddler's.
   * Absent from an API before TASK-251, which only knew runs. */
  activity?: RunActivity;
  /**
   * How far the planned route's shape is turned, as RouteResult.rotation_deg
   * (TASK-232): the drawing is shown turned back. Null for a run without a
   * route, one north up and every run saved before; missing from an API
   * older than TASK-232 part C. Read through `bearingOf`.
   */
  rotation_deg?: number | null;
  /**
   * Where the run comes from (TASK-312, ADR-0272): "file" for an activity
   * of another app added from its file, shown «Imported». Missing from an
   * API older than TASK-312 part A: every run was recorded with MuW. Read
   * through `isImported`.
   */
  source?: RunSource;
  /**
   * The metres climbed, counted by the API from the heights of the fixes
   * (TASK-324): the post can show it (TASK-529). Null for a run whose fixes
   * had no heights and for every run saved before; missing from an API
   * older than TASK-324.
   */
  climb_m?: number | null;
  /** The planned route; null for a run without one. */
  route_preview: LatLon[] | null;
  track_preview: LatLon[];
};

/** One run whole, to show on the map. */
export type ActivityDetail = Omit<Activity, "route_preview" | "track_preview"> & {
  /** The planned route's similarity to its shape. */
  similarity: number | null;
  points: LatLon[] | null;
  track: LatLon[];
  /**
   * The planned route's walks, for a word with the pen up (TASK-199):
   * [from, to] indices into `points`. Empty for any other run; missing from
   * an API older than TASK-199. Read through `walksOf`, which trusts only
   * walks that fit the points.
   */
  walks?: Walk[];
  /**
   * Its pauses, in the order they were recorded (TASK-200); missing from an
   * API older than TASK-200. Nothing shows them yet.
   */
  pauses?: SavedPause[];
  /**
   * Its post as it was last shared (TASK-258): «Share» opens it as it was.
   * Null for a run whose post was never shared; missing from an API older
   * than TASK-258.
   */
  post?: RunPost | null;
  /**
   * A race on foot and in the air (TASK-305 part R6d): its parts in the air
   * on `track` and the two kinds added up. Missing for any other run, and
   * from an API older than R6d. Read through `activityFlightOf`
   * (src/air/flightLegs.ts), which trusts only what fits the track.
   */
  flight?: ActivityFlight;
};

/** An emoji on the post: its centre as shares of the picture's width and
 * height, from the top left (stickers.ts). */
export type PostEmoji = {
  emoji: string;
  x: number;
  y: number;
};

/**
 * The post of a run as the app shared it (TASK-258, ADR-0194 for the post):
 * enough to make the same picture again from the run, never the picture.
 * PUT /me/activities/{key}/post: packages/shared-types/fixtures/
 * run-post-request.json.
 */
export type RunPostRequest = {
  /** What was written over the drawing; null for a post without one. */
  title: string | null;
  /** The results shown, in the post's order: "distance", "time", "pace",
   * "climb" (TASK-529). */
  results: string[];
  emoji: PostEmoji[];
  /**
   * A flight's numbers, worked out on the phone from the flight kept whole
   * there (TASK-479 part F4b, ADR-0388 addition F): sent only with a
   * paragliding flight's post, and the API keeps them only on one. Absent
   * elsewhere: the post as before.
   */
  flight_numbers?: PostFlightNumbers;
};

/** The post kept, with when it was last shared (fixtures/run-post.json). */
export type RunPost = RunPostRequest & {
  shared_at: string;
};

/** A pause of a run saved, in seconds since the first point of its `track`,
 * only what of it lies inside the run. */
export type SavedPause = {
  from_s: number;
  to_s: number;
  auto: boolean;
  /** Only as true: a pause of the pen between two letters (TASK-199). */
  pen?: boolean;
};

/** Whether a run of the list, or whole, came from a file (TASK-312). */
export function isImported(run: Pick<Activity, "source">): boolean {
  return run.source !== undefined && run.source !== "muw";
}

/** A page of the list, the latest run first. */
export type ActivitiesPage = {
  activities: Activity[];
  /** What to ask the next page with; null on the last one. */
  next: string | null;
  /** How many runs the account has. */
  total: number;
};

/** A stretch of a run that is not of it, on the clock of its fixes. */
export type ActivityPause = {
  from_ms: number;
  to_ms: number;
  auto: boolean;
  /** Paused by the pen between two letters (TASK-198, TASK-199): sent only
   * as true, and only on a run along a word with the pen up. */
  pen?: boolean;
};

/**
 * A fix of a run sent: TrackFix, with the phone's height when it gave one
 * (TASK-324). The API counts the climb from it, for the totals of the
 * profile; POST /track-scores takes no height.
 */
export type ActivityFix = TrackFix & {
  /** Metres above sea level; sent only when known: an API older than
   * TASK-324 refuses the field. */
  altitude_m?: number;
};

/** What PUT /me/activities/{key} takes: the run as the app recorded it. The
 * API counts metres, seconds, climb and score itself. */
export type ActivityRequest = {
  track: ActivityFix[];
  pauses: ActivityPause[];
  /** The planned route and its similarity: both, or both null. */
  points: LatLon[] | null;
  similarity: number | null;
  shape: string | null;
  word: string | null;
  style: "round" | "block" | null;
  title: string | null;
  /**
   * The planned route's walks, for a word with the pen up (TASK-199): the
   * API scores the letters alone. Sent only then: an API older than
   * TASK-199 refuses a field it does not know.
   */
  walks?: Walk[];
  /**
   * How far the planned route's shape is turned, as RouteResult.rotation_deg
   * (TASK-232, ADR-0195). Sent only when the route is turned: an API older
   * than TASK-232 part C refuses the field.
   */
  rotation_deg?: number;
  /**
   * "file" for an activity added from a file of another app (TASK-312):
   * sent only then, since an API older than TASK-312 part A refuses the
   * field. Such a run is never sent again without it: it would count as
   * one recorded with MuW, for Play and the contests.
   */
  source?: RunSource;
  /**
   * How far the phone's clock was from UTC as the run began, in minutes
   * (+60 in Rome in winter; TASK-423 part C): the API reads the personal
   * challenges and the streak on the runner's own week and hours with it.
   * Added as the run is sent (`withOffset`); an API older than TASK-423
   * part C refuses the field.
   */
  utc_offset_min?: number;
  /**
   * What it was (TASK-707): the API counts it as that sport as it saves it,
   * with the names of a day of skiing and what «Play» makes of it. Before,
   * only its drawing said it, a moment later. Added as the run is sent
   * (`SaveOptions.sport`); without it the API takes a run.
   */
  activity?: RunActivity;
};

/** The most a clock is from UTC, as the API takes it: UTC−14 to UTC+14. */
export const UTC_OFFSET_MAX_MIN = 840;

/** How far the phone's clock is from UTC at the moment `ms`, in minutes:
 * +60 in Rome in winter, −300 in New York. */
export function utcOffsetAt(ms: number): number {
  // 0 - …, not -…: on UTC that is 0, never -0.
  const offset = 0 - new Date(ms).getTimezoneOffset();
  return Number.isFinite(offset) ? offset : 0;
}

/**
 * `request` with the phone's offset from UTC at its first fix
 * (TASK-423 part C, docs/GIOCO.md §6.6): the same object when it has one
 * already, has no fix, comes from a file of another app (it does not count
 * for Play), or the offset is not one the API takes.
 */
export function withOffset(
  request: ActivityRequest,
  offsetAt: (ms: number) => number = utcOffsetAt,
): ActivityRequest {
  const first = request.track[0];
  if (
    request.utc_offset_min !== undefined ||
    request.source === "file" ||
    first === undefined
  ) {
    return request;
  }
  const offset = Math.round(offsetAt(first.time_ms));
  if (!Number.isFinite(offset) || Math.abs(offset) > UTC_OFFSET_MAX_MIN) {
    return request;
  }
  return { ...request, utc_offset_min: offset };
}

/**
 * `request` saying that it was `sport` (TASK-707). The same object when it
 * says its own already (`flightQueue.ts`), or for a sport saved without a
 * track, which the API refuses with one.
 */
export function withSport(
  request: ActivityRequest,
  sport: RunActivity,
): ActivityRequest {
  return request.activity !== undefined ||
    (TRACKLESS_ACTIVITIES as readonly RunActivity[]).includes(sport)
    ? request
    : { ...request, activity: sport };
}

/**
 * `request` as an app older than TASK-423 part D sends it, without the
 * offset from UTC: an API before TASK-423 part C refuses the field, and
 * keeps the run on UTC. The same object when it has none.
 */
export function withoutOffset(request: ActivityRequest): ActivityRequest {
  if (request.utc_offset_min === undefined) {
    return request;
  }
  const { utc_offset_min: _offset, ...older } = request;
  return older;
}

/**
 * `request` as an app older than TASK-199 sends it: without the walks,
 * without the pen on its pauses and without the turn of TASK-232. The same
 * object when it has none of them.
 */
export function withoutPenUp(request: ActivityRequest): ActivityRequest {
  if (
    request.walks === undefined &&
    request.rotation_deg === undefined &&
    !request.pauses.some((p) => "pen" in p)
  ) {
    return request;
  }
  const { walks: _walks, rotation_deg: _turn, ...older } = request;
  return {
    ...older,
    pauses: request.pauses.map(({ pen: _pen, ...pause }) => pause),
  };
}

/**
 * `request` as an app older than TASK-324 sends it, without the heights of
 * its fixes: an API before it refuses them, and keeps the run without its
 * climb. The same object when no fix has one.
 */
export function withoutHeights(request: ActivityRequest): ActivityRequest {
  if (!request.track.some((fix) => "altitude_m" in fix)) {
    return request;
  }
  return {
    ...request,
    track: request.track.map(({ altitude_m: _height, ...fix }) => fix),
  };
}

/**
 * `request` as an app older than TASK-232 part C sends it, without the turn
 * of its route: an API before it refuses the field, and keeps the run as
 * one north up. The same object when it has none.
 */
export function withoutTurn(request: ActivityRequest): ActivityRequest {
  if (request.rotation_deg === undefined) {
    return request;
  }
  const { rotation_deg: _turn, ...older } = request;
  return older;
}

type Options = { fetchFn?: typeof fetch; key?: string | null };

type SaveOptions = Options & {
  /** The phone's offset from UTC at a moment; the tests give theirs. */
  offsetAt?: (ms: number) => number;
  /** What it was, when its drawing says it too, a moment later (TASK-707):
   * the API may not know it yet, and then the activity goes without it. */
  sport?: RunActivity;
  /** The sports the API did not know, in one round of activities sent: the
   * next ones of the same sport go without it at once. Written here. */
  unknownSports?: Set<RunActivity>;
};

/** The most activities a page of the list holds (`MAX_PAGE_SIZE` of the
 * API): what a reader of days far back asks for (TASK-538). */
export const MAX_ACTIVITIES_PAGE = 50;

type PageOptions = Options & {
  /** How many activities the page holds; the API's own page without it. */
  limit?: number;
};

/** GET /me/activities: a page, the first without a `cursor`. */
export function fetchActivities(
  baseUrl: string,
  token: string,
  cursor: string | null = null,
  options: PageOptions = {},
): Promise<AccountOutcome<ActivitiesPage>> {
  const { limit, ...asked } = options;
  const params = [
    ...(cursor === null ? [] : [`cursor=${encodeURIComponent(cursor)}`]),
    ...(limit === undefined ? [] : [`limit=${limit}`]),
  ];
  const query = params.length === 0 ? "" : `?${params.join("&")}`;
  return ask(
    baseUrl,
    `/me/activities${query}`,
    { method: "GET", token },
    isActivitiesPage,
    asked,
  );
}

/** GET /me/activities/{key}: the run whole. */
export function fetchActivity(
  baseUrl: string,
  token: string,
  id: string,
  options: Options = {},
): Promise<AccountOutcome<ActivityDetail>> {
  return ask(
    baseUrl,
    `/me/activities/${id}`,
    { method: "GET", token },
    isActivityDetail,
    options,
  );
}

/**
 * PUT /me/activities/{key}: saved once, however many times it is sent,
 * with the phone's offset from UTC (TASK-423). An API older than TASK-423
 * part C refuses the offset: the run goes again without it. A
 * run with the heights of its fixes that the API refuses is first sent
 * again without them (TASK-324, ADR-0284); a run along a turned route then
 * without the turn (TASK-232, ADR-0195); a run along a word with the pen up
 * goes once more as an older app sends it (TASK-199, ADR-0158): an API
 * older than TASK-199 keeps it, scored on the whole route, rather than the
 * run being lost.
 *
 * Before all that, once more without its `sport` (TASK-707), under the same
 * key: an API that does not know the sport yet keeps the activity as a run,
 * and its drawing says the sport, as before. One refused without it as well is
 * refused for something else: its sport stays, and so does the reason to tell.
 */
export async function saveActivity(
  baseUrl: string,
  token: string,
  id: string,
  request: ActivityRequest,
  { offsetAt, sport, unknownSports, ...options }: SaveOptions = {},
): Promise<AccountOutcome<Activity>> {
  const put = (body: ActivityRequest) =>
    ask(
      baseUrl,
      `/me/activities/${id}`,
      { method: "PUT", body, token },
      isActivity,
      options,
    );
  const refused = (outcome: AccountOutcome<Activity>) =>
    outcome.kind === "api_error" && outcome.code === "invalid_request";
  const unsaid = withOffset(request, offsetAt);
  let sent =
    sport === undefined || unknownSports?.has(sport) === true
      ? unsaid
      : withSport(unsaid, sport);
  let outcome = await put(sent);
  // Said or not, a run is a run: for that alone it is not sent again, unless
  // the API is one that knows no sport at all.
  if (
    sport !== undefined &&
    sent !== unsaid &&
    refused(outcome) &&
    (sport !== "running" || refusesSport(outcome))
  ) {
    const without = await put(unsaid);
    const unknown = refusesSport(outcome);
    if (unknown || without.kind === "ok") {
      unknownSports?.add(sport);
    }
    if (unknown || !refused(without)) {
      sent = unsaid;
      outcome = without;
    }
  }
  for (const older of [withoutOffset, withoutHeights, withoutTurn, withoutPenUp]) {
    const next = older(sent);
    if (refused(outcome) && next !== sent) {
      sent = next;
      outcome = await put(sent);
    }
  }
  return outcome;
}

/** Whether an answer says that the API does not know the sport: it names each
 * field it refuses, «activity: Input should be …; …» (`validation_message` in
 * services/api/shaperoute_api/app.py). */
function refusesSport(outcome: AccountOutcome<Activity>): boolean {
  return outcome.kind === "api_error" && /(^|; )activity: /.test(outcome.message);
}

/** PUT /me/activities/{key}/post: the post as shared now, over the one
 * before (TASK-258). 404 for a run the API does not have. */
export function savePost(
  baseUrl: string,
  token: string,
  id: string,
  request: RunPostRequest,
  options: Options = {},
): Promise<AccountOutcome<RunPost>> {
  return ask(
    baseUrl,
    `/me/activities/${id}/post`,
    { method: "PUT", body: request, token },
    isRunPost,
    options,
  );
}

/** DELETE /me/activities/{key}: gone, or never there. */
export function removeActivity(
  baseUrl: string,
  token: string,
  id: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    `/me/activities/${id}`,
    { method: "DELETE", token },
    isEmpty,
    options,
  );
}

function isEmpty(body: unknown, status: number): body is null {
  return status === 204 && body === null;
}

function isPoint(value: unknown): value is LatLon {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((n) => typeof n === "number" && Number.isFinite(n))
  );
}

function isLine(value: unknown): value is LatLon[] {
  return Array.isArray(value) && value.every(isPoint);
}

function isText(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

/** A number of the answer, or null for none. */
const isNumberOrNull = isNullable(isFiniteNumber);

function isPause(value: unknown): value is SavedPause {
  return (
    isRecord(value) &&
    typeof value.from_s === "number" &&
    typeof value.to_s === "number" &&
    typeof value.auto === "boolean" &&
    (value.pen === undefined || typeof value.pen === "boolean")
  );
}

/** What the list and the whole run share. */
function isPostEmoji(value: unknown): value is PostEmoji {
  return (
    isRecord(value) &&
    typeof value.emoji === "string" &&
    typeof value.x === "number" &&
    typeof value.y === "number"
  );
}

export function isRunPost(body: unknown): body is RunPost {
  return (
    isRecord(body) &&
    isText(body.title) &&
    Array.isArray(body.results) &&
    body.results.every((result) => typeof result === "string") &&
    Array.isArray(body.emoji) &&
    body.emoji.every(isPostEmoji) &&
    typeof body.shared_at === "string"
  );
}

function hasFields(body: Record<string, unknown>): boolean {
  return (
    typeof body.id === "string" &&
    typeof body.started_at === "string" &&
    isText(body.place) &&
    isText(body.shape) &&
    isText(body.word) &&
    isText(body.style) &&
    isText(body.title) &&
    typeof body.distance_m === "number" &&
    typeof body.duration_s === "number" &&
    isNumberOrNull(body.score) &&
    isNumberOrNull(body.fidelity) &&
    (body.rotation_deg === undefined || isNumberOrNull(body.rotation_deg)) &&
    (body.source === undefined || typeof body.source === "string") &&
    (body.climb_m === undefined || isNumberOrNull(body.climb_m))
  );
}

export function isActivity(body: unknown): body is Activity {
  return (
    isRecord(body) &&
    hasFields(body) &&
    (body.route_preview === null || isLine(body.route_preview)) &&
    isLine(body.track_preview)
  );
}

export function isActivityDetail(body: unknown): body is ActivityDetail {
  return (
    isRecord(body) &&
    hasFields(body) &&
    isNumberOrNull(body.similarity) &&
    (body.points === null || isLine(body.points)) &&
    isLine(body.track) &&
    body.track.length >= 2 &&
    (body.pauses === undefined ||
      (Array.isArray(body.pauses) && body.pauses.every(isPause))) &&
    (body.post === undefined || body.post === null || isRunPost(body.post))
  );
}

export function isActivitiesPage(body: unknown): body is ActivitiesPage {
  return (
    isRecord(body) &&
    Array.isArray(body.activities) &&
    body.activities.every(isActivity) &&
    isText(body.next) &&
    typeof body.total === "number"
  );
}
