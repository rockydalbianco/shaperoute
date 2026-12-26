import {
  type MyPreventionPost,
  PREVENTION_EXERCISE_PATTERN,
  PREVENTION_EXERCISES_MAX,
  PREVENTION_MINUTES_MAX,
  PREVENTION_POST_VISIBILITIES,
  PREVENTION_ZONES,
  type PreventionDone,
  type PreventionPostRequest,
  type PreventionPostVisibility,
  type PreventionZone,
} from "@shaperoute/shared-types";

import { keptList } from "../storage/keptList";
import { type AccountOutcome, ask } from "./accounts";
import { worthAgain } from "./drawings";
import { isRecord } from "./guards";

/**
 * A «Prevention» routine done, as a post (TASK-634 part D, ADR-0481,
 * docs/API.md «Prevention posts»): a drawing without a run that says the
 * zone, the minutes and the exercises done, made with a key the phone
 * chose. Others read it as any drawing, with `source: "prevention"` and
 * what was done in `prevention`.
 *
 * As a stretching routine posted (api/routinePosts.ts): the post goes
 * first into a file on the phone, then to the API, now or when there is a
 * network, with the same key, so a post sent twice is one post. Once on
 * the API it leaves the file: its owner deletes it as any post of theirs.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function postPath(key: string): string {
  return `/me/prevention-posts/${encodeURIComponent(key)}`;
}

export function isPreventionZone(value: unknown): value is PreventionZone {
  return PREVENTION_ZONES.some((zone) => zone === value);
}

export function isPreventionPostVisibility(
  value: unknown,
): value is PreventionPostVisibility {
  return PREVENTION_POST_VISIBILITIES.some((one) => one === value);
}

/** Whether `value` is what a post says was done: the field `prevention` of
 * a drawing and of the copy kept on the phone. */
export function isPreventionDone(value: unknown): value is PreventionDone {
  return (
    isRecord(value) &&
    isPreventionZone(value.zone) &&
    typeof value.minutes === "number" &&
    Number.isInteger(value.minutes) &&
    value.minutes >= 1 &&
    value.minutes <= PREVENTION_MINUTES_MAX &&
    Array.isArray(value.exercises) &&
    value.exercises.length >= 1 &&
    value.exercises.length <= PREVENTION_EXERCISES_MAX &&
    value.exercises.every(
      (key) => typeof key === "string" && PREVENTION_EXERCISE_PATTERN.test(key),
    )
  );
}

export function isMyPreventionPost(body: unknown): body is MyPreventionPost {
  return (
    isRecord(body) &&
    typeof body.key === "string" &&
    typeof body.id === "string" &&
    (body.description === null || typeof body.description === "string") &&
    isPreventionPostVisibility(body.visibility) &&
    typeof body.published_at === "string" &&
    isPreventionDone(body.prevention)
  );
}

/** PUT /me/prevention-posts/{key}: made and published the first time; sent
 * again, the post keeps what it was made with. */
export function savePreventionPost(
  baseUrl: string,
  token: string,
  key: string,
  request: PreventionPostRequest,
  options: Options = {},
): Promise<AccountOutcome<MyPreventionPost>> {
  return ask(
    baseUrl,
    postPath(key),
    { method: "PUT", body: request, token },
    isMyPreventionPost,
    options,
  );
}

// The file of the routines done on this phone and not on the API yet.

export const PREVENTION_POST_OUTBOX_FILE = "prevention-post-outbox.json";
/** The posts of one account waiting to go up. */
export const MAX_PREVENTION_POSTS_WAITING = 20;

export type PreventionPostKept = {
  /** The account it belongs to (User.id). */
  owner: number;
  /** The key the phone made for it (gymKey). */
  key: string;
  request: PreventionPostRequest;
  /** When the routine was finished here, in ms: the oldest goes first. */
  at: number;
  /** The API will not take it (422, 409): it is not sent again. */
  refused?: string;
};

function isPreventionPostKept(value: unknown): value is PreventionPostKept {
  if (!isRecord(value)) {
    return false;
  }
  const request = value.request;
  return (
    typeof value.owner === "number" &&
    typeof value.key === "string" &&
    typeof value.at === "number" &&
    isRecord(request) &&
    isPreventionDone(request.prevention) &&
    isPreventionPostVisibility(request.visibility)
  );
}

// Written so that a write cut short loses no post that was there (TASK-252).
const kept = keptList(PREVENTION_POST_OUTBOX_FILE, isPreventionPostKept);

/** Every post of the file, of every account. */
export function loadPreventionPosts(): PreventionPostKept[] {
  return kept.load();
}

/** What keeping a post did: kept, too many waiting, or the phone refused. */
export type PreventionPostKeep = "kept" | "full" | "not_written";

/** Keeps a routine done, `key` made by the caller, until the API has it. */
export function keepPreventionPost(
  owner: number,
  key: string,
  request: PreventionPostRequest,
  nowMs: number = Date.now(),
): PreventionPostKeep {
  const list = kept.load();
  const waiting = list.filter((one) => one.owner === owner && !one.refused);
  if (waiting.length >= MAX_PREVENTION_POSTS_WAITING) {
    return "full";
  }
  return kept.save([
    ...list.filter((one) => !(one.owner === owner && one.key === key)),
    { owner, key, request, at: nowMs },
  ])
    ? "kept"
    : "not_written";
}

function change(
  owner: number,
  key: string,
  to: (one: PreventionPostKept) => PreventionPostKept | null,
): void {
  kept.save(
    kept.load().flatMap((one) => {
      if (one.owner !== owner || one.key !== key) {
        return [one];
      }
      const next = to(one);
      return next === null ? [] : [next];
    }),
  );
}

/** The words of an API without the route asked (FastAPI's own 404). Its
 * code, `http_error`, is also that of a key already taken: the words tell
 * them apart, and services/api/tests/test_routes.py holds them. */
const NO_ROUTE = "Not Found";

/** The app is newer than the API, which has no such route yet: a post
 * marked refused for that would be lost, and nobody told. */
function routeMissing(outcome: AccountOutcome<unknown>): boolean {
  return (
    outcome.kind === "api_error" &&
    outcome.code === "http_error" &&
    outcome.message === NO_ROUTE
  );
}

/** What a round of sending did: something reached the API, and whether it
 * stopped for want of a network. */
export type PreventionPostsSent = { sent: boolean; stopped: boolean };

/**
 * Sends the posts of `owner` still waiting, the oldest first. A round stops
 * at the first call that may work later (no network, the API busy or
 * without the route yet, a session ended): the rest waits for the next.
 */
export async function sendWaitingPreventionPosts(
  url: string,
  token: string,
  owner: number,
  options: { fetchFn?: typeof fetch } = {},
): Promise<PreventionPostsSent> {
  let sent = false;
  const waiting = kept
    .load()
    .filter((one) => one.owner === owner && !one.refused)
    .sort((a, b) => a.at - b.at);
  for (const one of waiting) {
    const post = await savePreventionPost(url, token, one.key, one.request, options);
    if (post.kind === "ok") {
      change(owner, one.key, () => null);
      sent = true;
      continue;
    }
    if (
      worthAgain(post) ||
      routeMissing(post) ||
      (post.kind === "api_error" &&
        (post.code === "session_expired" || post.code === "not_signed_in"))
    ) {
      return { sent, stopped: true };
    }
    if (post.kind === "api_error") {
      // Refused: it stays here, marked, and is not sent again. Any other
      // answer is not the API's word (a proxy, the page of a public
      // Wi-Fi): the post waits, and does not hold those after it.
      const refused = post.code;
      change(owner, one.key, (now) => ({ ...now, refused }));
    }
  }
  return { sent, stopped: false };
}
