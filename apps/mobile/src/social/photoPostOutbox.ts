import { File, Paths } from "expo-file-system";

import type { AccountOutcome } from "../api/accounts";
import { isOwnRefusal, type NotNow, notNow } from "../api/notNow";
import {
  type PhotoPostChoice,
  isPhotoPostVisibility,
  removePhotoPost,
  removePhotoPostPhoto,
  savePhotoPost,
  savePhotoPostOrder,
  savePhotoPostPhoto,
} from "../api/photoPosts";
import { keptList } from "../storage/keptList";

/**
 * The posts of photos only not on the API yet (TASK-312 part C2), in a file
 * of their own: a post made, changed or deleted without a network goes when
 * the app next has one. Each belongs to the account signed in when it was
 * posted. Its photos wait each in a file of their own, already shrunk, as
 * the photos of a run (drawingPhotos.ts), and leave the phone once the API
 * has them: unlike a run's, a post of photos only is always seen by others,
 * so its photos are kept on the server, not here (ADR-0170).
 *
 * The order of a send is the API's: the post, then its photos (the first
 * publishes it), then the places emptied, then the order. A post the API
 * refuses (422) stays here, marked, and is not sent again.
 */

export const PHOTO_POST_OUTBOX_FILE = "photo-post-outbox.json";
/** The files of the photos start with this: one per photo. */
export const PHOTO_POST_PHOTO_PREFIX = "photo-post-photo-";
/** The posts of one account the phone holds. */
export const MAX_PHOTO_POSTS_WAITING = 20;

export type PhotoPostWaiting = {
  /** The account it belongs to (User.id). */
  owner: number;
  /** The key the phone made for it (gymKey). */
  key: string;
  /** The post as it should be: every field, every time. */
  choice: PhotoPostChoice;
  /** The places whose photo is in a file here, not on the API yet. */
  photos: number[];
  /** The places to empty on the API. */
  removed: number[];
  /** The order to send, `photo:2`…; null: none chosen since last sent. */
  order: string[] | null;
  /** The API has the choice, and only photos, places or the order are left:
   * it is not sent again, or it would make again a post deleted since from
   * another phone, or undo a change made there (TASK-705). */
  taken?: boolean;
  /** Deleted on this phone: the API is to delete it too. */
  deleted?: boolean;
  /** The API will not take it: it is not sent again. */
  refused?: { code: string; message: string };
};

function isNumbers(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((n) => typeof n === "number");
}

function isChoice(value: unknown): value is PhotoPostChoice {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    (item.title === null || typeof item.title === "string") &&
    (item.description === null || typeof item.description === "string") &&
    isPhotoPostVisibility(item.visibility) &&
    Array.isArray(item.tags) &&
    item.tags.every((tag) => typeof tag === "string")
  );
}

function isPhotoPostWaiting(value: unknown): value is PhotoPostWaiting {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.owner === "number" &&
    typeof item.key === "string" &&
    isChoice(item.choice) &&
    isNumbers(item.photos) &&
    isNumbers(item.removed) &&
    (item.order === null ||
      (Array.isArray(item.order) && item.order.every((o) => typeof o === "string")))
  );
}

// Written so that a write cut short loses no post that was there (TASK-252).
const kept = keptList(PHOTO_POST_OUTBOX_FILE, isPhotoPostWaiting);

function photoFile(owner: number, key: string, n: number): File {
  return new File(Paths.document, `${PHOTO_POST_PHOTO_PREFIX}${owner}-${key}-${n}.b64`);
}

function writeFile(file: File, base64: string): boolean {
  try {
    file.create({ overwrite: true });
    file.write(base64);
    return true;
  } catch {
    return false;
  }
}

function readFile(file: File): string | null {
  try {
    return file.exists ? file.textSync() : null;
  } catch {
    return null;
  }
}

function deleteFile(file: File): void {
  try {
    if (file.exists) {
      file.delete();
    }
  } catch {
    // A file that will not go leaves a photo behind, nothing worse.
  }
}

function same(item: PhotoPostWaiting, owner: number, key: string): boolean {
  return item.owner === owner && item.key === key;
}

export function loadPhotoPostOutbox(): PhotoPostWaiting[] {
  return kept.load();
}

/** The post of `owner` with `key` still on this phone, if any. */
export function waitingPost(owner: number, key: string): PhotoPostWaiting | null {
  return kept.load().find((item) => same(item, owner, key)) ?? null;
}

/** What a change of a post did: kept, too many waiting, or the phone
 * refused a file. */
export type PhotoPostKept = "kept" | "full" | "not_written";

/** A change of a post: the post whole, the photos added (place and JPEG in
 * base64), the places emptied, and the order when it changed. */
export type PhotoPostChange = {
  owner: number;
  key: string;
  choice: PhotoPostChoice;
  added: { n: number; base64: string }[];
  removed: number[];
  order: string[] | null;
};

/**
 * Keeps a change of a post until the API has it: on top of any change of
 * the same post still waiting, whose photos and emptied places it adds to.
 * A post marked refused is tried again with the change.
 */
export function keepPhotoPost(change: PhotoPostChange): PhotoPostKept {
  const list = kept.load();
  const before = list.find((item) => same(item, change.owner, change.key));
  if (
    before === undefined &&
    list.filter((item) => item.owner === change.owner).length >= MAX_PHOTO_POSTS_WAITING
  ) {
    return "full";
  }
  for (const photo of change.added) {
    if (!writeFile(photoFile(change.owner, change.key, photo.n), photo.base64)) {
      return "not_written";
    }
  }
  const addedPlaces = change.added.map((photo) => photo.n);
  const removed = change.removed.filter((n) => !addedPlaces.includes(n));
  for (const n of removed) {
    deleteFile(photoFile(change.owner, change.key, n));
  }
  const photos = [
    ...(before?.photos ?? []).filter(
      (n) => !removed.includes(n) && !addedPlaces.includes(n),
    ),
    ...addedPlaces,
  ];
  const next: PhotoPostWaiting = {
    owner: change.owner,
    key: change.key,
    choice: change.choice,
    photos,
    removed: [
      ...(before?.removed ?? []).filter((n) => !addedPlaces.includes(n)),
      ...removed.filter((n) => !(before?.removed ?? []).includes(n)),
    ],
    order: change.order ?? before?.order ?? null,
  };
  return kept.save([...list.filter((item) => item !== before), next])
    ? "kept"
    : "not_written";
}

/** Marks the post `key` of `owner` as deleted here: the API is told, and
 * its photos still waiting leave the phone now. */
export function keepPhotoPostDeleted(owner: number, key: string): boolean {
  const list = kept.load();
  const before = list.find((item) => same(item, owner, key));
  for (const n of before?.photos ?? []) {
    deleteFile(photoFile(owner, key, n));
  }
  const gone: PhotoPostWaiting = {
    owner,
    key,
    choice: before?.choice ?? {
      title: null,
      description: null,
      visibility: "everyone",
      tags: [],
    },
    photos: [],
    removed: [],
    order: null,
    deleted: true,
  };
  return kept.save([...list.filter((item) => item !== before), gone]);
}

/** The JPEG in base64 of a photo still waiting, to show it. */
export function waitingPhoto(owner: number, key: string, n: number): string | null {
  return readFile(photoFile(owner, key, n));
}

function stop(owner: number, key: string): void {
  const list = kept.load();
  const next = list.filter((item) => !same(item, owner, key));
  if (next.length !== list.length) {
    kept.save(next);
  }
}

function update(
  owner: number,
  key: string,
  change: (item: PhotoPostWaiting) => PhotoPostWaiting,
): void {
  const list = kept.load();
  kept.save(list.map((item) => (same(item, owner, key) ? change(item) : item)));
}

/** Forgets every post waiting of `owner` and their photos: its account was
 * deleted, or signed out for good. */
export function forgetPhotoPostsOf(owner: number): void {
  const list = kept.load();
  for (const item of list.filter((other) => other.owner === owner)) {
    for (const n of item.photos) {
      deleteFile(photoFile(owner, item.key, n));
    }
  }
  kept.save(list.filter((item) => item.owner !== owner));
}

type Options = { fetchFn?: typeof fetch };

/** What a round of sending did: something reached the API, and whether it
 * stopped for want of a network. */
export type PhotoPostsSent = { sent: boolean; stopped: boolean };

/** What the API said to a post it will never take: a text or a tag of it
 * (422), or a key of another post (409). */
function refusal(
  outcome: AccountOutcome<unknown>,
): { code: string; message: string } | null {
  return outcome.kind === "api_error" && notNow(outcome) === null
    ? { code: outcome.code, message: outcome.message }
    : null;
}

/** Whether `item` is still the post to send: neither deleted here nor chosen
 * otherwise since. */
function isStillSame(item: PhotoPostWaiting): boolean {
  const now = waitingPost(item.owner, item.key);
  return (
    now !== null &&
    now.deleted !== true &&
    JSON.stringify(now.choice) === JSON.stringify(item.choice)
  );
}

/** Takes `n` out of the photos still to send, or of the places to empty. */
function done(owner: number, key: string, part: "photos" | "removed", n: number): void {
  update(owner, key, (other) => ({
    ...other,
    [part]: other[part].filter((place) => place !== n),
  }));
}

/** What became of the parts of a post: whether some must wait (notNow.ts), or
 * the API has no such post any more, and whether a photo went. */
type PartsSent = { waits: NotNow | "gone" | null; went: boolean };

/** What goes after a post: its photos one by one, the places emptied, and
 * the order once all the rest went. A photo or a place that must wait stays
 * alone in the file: those after it go, or one photo the API fails on would
 * keep the post from being seen. What concerns all of them stops here, and so
 * does the post deleted, or chosen otherwise, while they go. */
async function sendParts(
  url: string,
  token: string,
  owner: number,
  item: PhotoPostWaiting,
  options: Options,
): Promise<PartsSent> {
  const parts: PartsSent = { waits: null, went: false };
  for (const n of item.photos) {
    if (!isStillSame(item)) {
      return { ...parts, waits: "this_waits" };
    }
    const base64 = readFile(photoFile(owner, item.key, n));
    if (base64 !== null) {
      const photo = await savePhotoPostPhoto(url, token, item.key, n, base64, options);
      if (isOwnRefusal(photo)) {
        return { ...parts, waits: "gone" };
      }
      const waits = notNow(photo);
      if (waits === "all_wait") {
        return { ...parts, waits };
      }
      if (waits === "this_waits") {
        parts.waits = waits;
        continue;
      }
      parts.went ||= photo.kind === "ok";
      if (readFile(photoFile(owner, item.key, n)) !== base64) {
        // Changed or taken off while it went: as it is now goes next.
        parts.waits = "this_waits";
        continue;
      }
    }
    // Sent, refused (not a picture) or lost: it waits no more.
    deleteFile(photoFile(owner, item.key, n));
    done(owner, item.key, "photos", n);
  }
  for (const n of item.removed) {
    const emptied = await removePhotoPostPhoto(url, token, item.key, n, options);
    if (isOwnRefusal(emptied)) {
      return { ...parts, waits: "gone" };
    }
    const waits = notNow(emptied);
    if (waits === "all_wait") {
      return { ...parts, waits };
    }
    if (waits === "this_waits") {
      parts.waits = waits;
      continue;
    }
    done(owner, item.key, "removed", n);
  }
  if (parts.waits === null && item.order !== null) {
    const order = await savePhotoPostOrder(url, token, item.key, item.order, options);
    parts.waits = isOwnRefusal(order) ? "gone" : notNow(order);
  }
  return parts;
}

/**
 * Sends the posts of `owner` still waiting: the deletions first, as a post
 * deleted here is still seen by others and nothing of another post is to
 * hold it; then the others, the oldest first, each whole, then its photos
 * one by one, the places emptied, the order; one the API has already is not
 * sent again before its photos. An answer that is not a «no»
 * (notNow.ts) leaves the post in the file, its deletion and its photos too:
 * the round goes on to the next, or stops where none would go (no network,
 * the API busy, the session ended).
 */
export async function sendWaitingPhotoPosts(
  url: string,
  token: string,
  owner: number,
  options: Options = {},
): Promise<PhotoPostsSent> {
  let sent = false;
  const waiting = kept
    .load()
    .filter((item) => item.owner === owner && item.refused === undefined)
    .sort((a, b) => Number(b.deleted === true) - Number(a.deleted === true));
  for (const { key } of waiting) {
    // As it is now: deleted or changed while another went, it is that.
    const item = waitingPost(owner, key);
    if (item === null || item.refused !== undefined) {
      continue;
    }
    if (item.deleted === true) {
      const waits = notNow(await removePhotoPost(url, token, item.key, options));
      if (waits === "all_wait") {
        return { sent, stopped: true };
      }
      if (waits === null) {
        stop(owner, item.key);
        sent = true;
      }
      continue;
    }
    if (item.taken !== true) {
      let post = await savePhotoPost(url, token, item.key, item.choice, options);
      if (
        post.kind === "api_error" &&
        post.code === "invalid_request" &&
        item.choice.tags.length > 0 &&
        isStillSame(item)
      ) {
        // A tag may be of an account since deleted: without them the post
        // goes, and one to narrow does not stay open to everyone.
        const untagged = { ...item.choice, tags: [] };
        post = await savePhotoPost(url, token, item.key, untagged, options);
      }
      const refused = refusal(post);
      if (refused !== null) {
        // The «no» is to the post as it was sent. Deleted or changed while it
        // went, it is not marked: its deletion, or the change, still goes.
        if (isStillSame(item)) {
          update(owner, item.key, (other) => ({ ...other, refused }));
        }
        continue;
      }
      if (post.kind !== "ok") {
        if (notNow(post) === "all_wait") {
          return { sent, stopped: true };
        }
        continue;
      }
      if (!isStillSame(item)) {
        // It goes as it is now with the next round.
        sent = true;
        continue;
      }
      update(owner, item.key, (other) => ({ ...other, taken: true }));
    }
    const { waits, went } = await sendParts(url, token, owner, item, options);
    // A photo published the post: the Feed is to read it again.
    sent ||= went;
    if (waits === "all_wait") {
      return { sent, stopped: true };
    }
    if (waits === "this_waits") {
      continue;
    }
    if (waits === "gone") {
      // Deleted from another phone: nothing of it goes any more.
      if (isStillSame(item)) {
        for (const n of waitingPost(owner, item.key)?.photos ?? []) {
          deleteFile(photoFile(owner, item.key, n));
        }
        stop(owner, item.key);
      }
      sent = true;
      continue;
    }
    // A change made while this one went stays for the next round, whole:
    // sending it again changes nothing the API has already. So does a
    // deletion: its DELETE goes then (TASK-569).
    const now = waitingPost(owner, item.key);
    if (
      now !== null &&
      now.deleted !== true &&
      now.photos.length === 0 &&
      now.removed.length === 0 &&
      JSON.stringify([now.choice, now.order]) ===
        JSON.stringify([item.choice, item.order])
    ) {
      stop(owner, item.key);
    }
    sent = true;
  }
  return { sent, stopped: false };
}
