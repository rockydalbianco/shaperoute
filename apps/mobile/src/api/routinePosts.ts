import {
  type MyRoutinePost,
  ROUTINE_POST_VISIBILITIES,
  type RoutinePostRequest,
  type RoutinePostVisibility,
} from "@shaperoute/shared-types";

import { keptList } from "../storage/keptList";
import { type AccountOutcome, ask } from "./accounts";
import { isStretchRoutinePosted } from "./stretchRoutines";
import { isRecord } from "./guards";
import { notNow } from "./notNow";

/**
 * A stretching routine as a post (TASK-466 part EB, ADR-0378, docs/API.md
 * «Routine posts»): a drawing without a run that carries a copy of the
 * routine as it was at «Post», made with a key the phone chose. Others read
 * it as any drawing, with `source: "routine"` and the copy in `routine`.
 *
 * As the gym plans posted (api/planPosts.ts): «Post» goes first into a
 * file on the phone, then to the API, now or when there is a network, with
 * the same key, so a «Post» sent twice is one post. Once on the API it
 * stays in the file with the id the others open it by, so that its owner
 * can still delete it from this phone.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function postPath(key: string): string {
  return `/me/routine-posts/${encodeURIComponent(key)}`;
}

export function isRoutinePostVisibility(
  value: unknown,
): value is RoutinePostVisibility {
  return ROUTINE_POST_VISIBILITIES.some((visibility) => visibility === value);
}

export function isMyRoutinePost(body: unknown): body is MyRoutinePost {
  return (
    isRecord(body) &&
    typeof body.key === "string" &&
    typeof body.id === "string" &&
    (body.description === null || typeof body.description === "string") &&
    isRoutinePostVisibility(body.visibility) &&
    typeof body.published_at === "string" &&
    isStretchRoutinePosted(body.routine)
  );
}

/** The API's 204, and no other: a page of a public Wi-Fi answers 200, and the
 * post would stay on the API with its deletion forgotten (TASK-705). */
function isNothing(body: unknown, status: number): body is null {
  return status === 204 && body === null;
}

/** PUT /me/routine-posts/{key}: made and published the first time; sent
 * again, only its line and who sees it change. */
export function saveRoutinePost(
  baseUrl: string,
  token: string,
  key: string,
  request: RoutinePostRequest,
  options: Options = {},
): Promise<AccountOutcome<MyRoutinePost>> {
  return ask(
    baseUrl,
    postPath(key),
    { method: "PUT", body: request, token },
    isMyRoutinePost,
    options,
  );
}

/** DELETE /me/routine-posts/{key}: 204, also for one that is not there. */
export function removeRoutinePost(
  baseUrl: string,
  token: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(baseUrl, postPath(key), { method: "DELETE", token }, isNothing, options);
}

// The file of the routines posted from this phone.

export const ROUTINE_POST_OUTBOX_FILE = "routine-post-outbox.json";
/** The posts of one account waiting to go up. */
export const MAX_ROUTINE_POSTS_WAITING = 20;
/** The posts already on the API this phone remembers, to delete them. */
export const MAX_ROUTINE_POSTS_SENT = 50;

export type RoutinePostKept = {
  /** The account it belongs to (User.id). */
  owner: number;
  /** The key the phone made for it (gymKey). */
  key: string;
  /** What «Post» sent. */
  request: RoutinePostRequest;
  /** «waiting»: not on the API yet; «sent»: on the API, as `id`;
   * «deleted»: deleted here, the API not told yet. */
  state: "waiting" | "sent" | "deleted";
  /** What the others open it with, once on the API. */
  id: string | null;
  /** When it was posted here, in ms: the oldest goes first. */
  at: number;
  /** The API will not take it (422): it is not sent again. */
  refused?: string;
};

function isRoutinePostKept(value: unknown): value is RoutinePostKept {
  if (!isRecord(value)) {
    return false;
  }
  const request = value.request;
  return (
    typeof value.owner === "number" &&
    typeof value.key === "string" &&
    (value.state === "waiting" ||
      value.state === "sent" ||
      value.state === "deleted") &&
    (value.id === null || typeof value.id === "string") &&
    typeof value.at === "number" &&
    isRecord(request) &&
    isStretchRoutinePosted(request.routine) &&
    (request.description === undefined ||
      request.description === null ||
      typeof request.description === "string") &&
    isRoutinePostVisibility(request.visibility)
  );
}

// Written so that a write cut short loses no post that was there (TASK-252).
const kept = keptList(ROUTINE_POST_OUTBOX_FILE, isRoutinePostKept);

/** Every post of the file, of every account. */
export function loadRoutinePosts(): RoutinePostKept[] {
  return kept.load();
}

/** What «Post» did: kept, too many waiting, or the phone refused the file. */
export type RoutinePostKeep = "kept" | "full" | "not_written";

/** Keeps a routine posted, `key` made by the caller, until the API has it. */
export function keepRoutinePost(
  owner: number,
  key: string,
  request: RoutinePostRequest,
  nowMs: number = Date.now(),
): RoutinePostKeep {
  const list = kept.load();
  const waiting = list.filter((one) => one.owner === owner && one.state === "waiting");
  if (waiting.length >= MAX_ROUTINE_POSTS_WAITING) {
    return "full";
  }
  const next: RoutinePostKept = {
    owner,
    key,
    request,
    state: "waiting",
    id: null,
    at: nowMs,
  };
  return kept.save([
    ...list.filter((one) => !(one.owner === owner && one.key === key)),
    next,
  ])
    ? "kept"
    : "not_written";
}

/** The key of one's own post opened by its id, when this phone posted it. */
export function routinePostKeyOf(owner: number, id: string): string | null {
  return (
    kept
      .load()
      .find((one) => one.owner === owner && one.id === id && one.state === "sent")
      ?.key ?? null
  );
}

/** Marks the post `key` of `owner` as deleted here: the API is told. A post
 * that never went up is just forgotten. */
export function keepRoutinePostDeleted(owner: number, key: string): boolean {
  const list = kept.load();
  const before = list.find((one) => one.owner === owner && one.key === key);
  if (before === undefined) {
    return true;
  }
  const others = list.filter((one) => one !== before);
  return kept.save(
    before.state === "waiting" ? others : [...others, { ...before, state: "deleted" }],
  );
}

function update(
  owner: number,
  key: string,
  change: (one: RoutinePostKept) => RoutinePostKept | null,
): void {
  const list = kept.load();
  const next = list.flatMap((one) => {
    if (one.owner !== owner || one.key !== key) {
      return [one];
    }
    const changed = change(one);
    return changed === null ? [] : [changed];
  });
  // Only the newest sent are remembered.
  const sent = next
    .filter((one) => one.owner === owner && one.state === "sent")
    .sort((a, b) => b.at - a.at);
  const forgotten = new Set(sent.slice(MAX_ROUTINE_POSTS_SENT));
  kept.save(next.filter((one) => !forgotten.has(one)));
}

/** What a round of sending did: something reached the API, and whether it
 * stopped for want of a network. */
export type RoutinePostsSent = { sent: boolean; stopped: boolean };

/**
 * Sends the posts of `owner` still waiting, the oldest first, and tells the
 * API of those deleted here. An answer that is not a «no» (notNow.ts) leaves
 * the post, or its deletion, in the file: the round goes on to the next, or
 * stops where none would go (no network, the API busy, the session ended).
 */
export async function sendWaitingRoutinePosts(
  url: string,
  token: string,
  owner: number,
  options: { fetchFn?: typeof fetch } = {},
): Promise<RoutinePostsSent> {
  let sent = false;
  const waiting = kept
    .load()
    .filter((one) => one.owner === owner && one.state !== "sent" && !one.refused)
    .sort((a, b) => a.at - b.at);
  for (const one of waiting) {
    if (one.state === "deleted") {
      const gone = await removeRoutinePost(url, token, one.key, options);
      const waits = notNow(gone);
      if (waits === "all_wait") {
        return { sent, stopped: true };
      }
      if (waits === "this_waits") {
        continue;
      }
      update(owner, one.key, () => null);
      sent = true;
      continue;
    }
    const post = await saveRoutinePost(url, token, one.key, one.request, options);
    if (post.kind === "ok") {
      update(owner, one.key, (now) =>
        // Deleted while it went: it is deleted next.
        now.state === "deleted"
          ? { ...now, id: post.value.id }
          : { ...now, state: "sent", id: post.value.id },
      );
      sent = true;
      continue;
    }
    const waits = notNow(post);
    if (waits === "all_wait") {
      return { sent, stopped: true };
    }
    if (waits === "this_waits") {
      continue;
    }
    if (post.kind === "api_error") {
      // Refused (a routine the API will not take, a key of another post):
      // it stays here, marked, and is not sent again.
      const refused = post.code;
      update(owner, one.key, (now) => ({ ...now, refused }));
    }
  }
  return { sent, stopped: false };
}
