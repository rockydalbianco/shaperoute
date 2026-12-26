import type { Visibility } from "@shaperoute/shared-types";
import { File, Paths } from "expo-file-system";

import { sessionEnded } from "../account/messages";
import { isSeen, removeDrawingPhoto, saveDrawingPhoto } from "../api/drawings";
import { isOwnRefusal, notNow } from "../api/notNow";
import { keptList } from "../storage/keptList";
import {
  forgetAllOrdersOf,
  forgetOrderOf,
  hasOrderToSend,
  keepOrder,
  orderOnPhone,
} from "./drawingOrder";
import {
  forgetAllOutfitsOf,
  forgetOutfit,
  forgetOutfitsOf,
  hasOutfitsToSend,
  outfitToSendAgain,
  syncOutfits,
} from "./outfit/outfitKept";

/**
 * The photos of the runs, on the phone (TASK-208, ADR-0170; the user's
 * choice: «use the phones' memory more than ours»). Each photo is a JPEG in
 * base64 in a file of the app's documents, already shrunk, beside the
 * runs still to go to the API (activities/outbox.ts); a list beside them
 * says, for each, whether the API has it. The API gets the photos of a run
 * only while others see its drawing («Everyone» or «Followers»), after the
 * drawing itself; with «Only me» it drops them, and they stay here. A run
 * deleted takes its photos with it. The photos of a run only its owner sees
 * never go from one phone to another.
 */

export const DRAWING_PHOTOS_FILE = "drawing-photos.json";
/** The files of the photos start with this: one per photo. */
export const DRAWING_PHOTO_PREFIX = "drawing-photo-";

export type PhotoKept = {
  /** The id of the account the run belongs to (User.id). */
  owner: number;
  /** The run's key in «My activities». */
  key: string;
  /** Its place, 1 to DRAWING_MAX_PHOTOS: which photo, not where it stands
   * in the post (drawingOrder.ts). */
  n: number;
  /** The API has it, in that place. */
  sent: boolean;
  /** Taken off on this phone while the API still has it: to be emptied
   * there. The file is gone already. */
  removed?: boolean;
};

/** A photo on this phone, as an `Image` shows it. */
export type PhonePhoto = { n: number; base64: string };

function isPhotoKept(value: unknown): value is PhotoKept {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.owner === "number" &&
    typeof item.key === "string" &&
    typeof item.n === "number" &&
    typeof item.sent === "boolean" &&
    (item.removed === undefined || typeof item.removed === "boolean")
  );
}

// Written so that a write cut short loses no photo that was there (TASK-252).
const kept = keptList(DRAWING_PHOTOS_FILE, isPhotoKept);

function photoFile(owner: number, key: string, n: number): File {
  return new File(Paths.document, `${DRAWING_PHOTO_PREFIX}${owner}-${key}-${n}.b64`);
}

function same(item: PhotoKept, owner: number, key: string, n?: number): boolean {
  return item.owner === owner && item.key === key && (n === undefined || item.n === n);
}

/** The list in the file, in its order; none when it cannot be read. */
export function loadDrawingPhotos(): PhotoKept[] {
  return kept.load();
}

function save(list: PhotoKept[]): boolean {
  return kept.save(list);
}

/** `item` in place of any entry for its photo. */
function withEntry(list: PhotoKept[], item: PhotoKept): PhotoKept[] {
  return [...list.filter((other) => !same(other, item.owner, item.key, item.n)), item];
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

/** What an `Image` shows of a photo on the phone: the JPEG itself. */
export function phonePhotoUri(base64: string): string {
  return `data:image/jpeg;base64,${base64}`;
}

/**
 * Keeps `base64` as the photo `n` of the run `key` of `owner`, in place of
 * any there; the API does not have it yet. False when the phone refused
 * the file: the photo is not kept.
 */
export function keepPhoto(
  owner: number,
  key: string,
  n: number,
  base64: string,
): boolean {
  if (!writeFile(photoFile(owner, key, n), base64)) {
    return false;
  }
  // A different picture loses its items on the API: they go again after it.
  outfitToSendAgain(owner, key, n);
  return save(withEntry(loadDrawingPhotos(), { owner, key, n, sent: false }));
}

/** Keeps the photos chosen at the end of a run, in order from place 1. */
export function keepPhotos(
  owner: number,
  key: string,
  photos: readonly string[],
): void {
  photos.forEach((base64, i) => {
    keepPhoto(owner, key, i + 1, base64);
  });
}

/** The photos of the run `key` on this phone, by place. */
export function photosOnPhone(owner: number, key: string): PhonePhoto[] {
  return loadDrawingPhotos()
    .filter((item) => same(item, owner, key) && item.removed !== true)
    .sort((a, b) => a.n - b.n)
    .flatMap((item) => {
      const base64 = readFile(photoFile(owner, key, item.n));
      return base64 === null || base64 === "" ? [] : [{ n: item.n, base64 }];
    });
}

/**
 * Takes the photo `n` off the phone, and leaves its place to be emptied on
 * the API with the next sync, always: the API may have a photo there that
 * this phone does not know of, one replaced since or one whose answer was
 * lost (TASK-705). Emptying an empty place changes nothing.
 */
export function removePhoto(owner: number, key: string, n: number): void {
  deleteFile(photoFile(owner, key, n));
  forgetOutfit(owner, key, n);
  save(withEntry(loadDrawingPhotos(), { owner, key, n, sent: true, removed: true }));
}

/** The run is gone: its photos go with it, here and (with it) on the API,
 * and their order (TASK-348) and items (TASK-394). */
export function forgetPhotosOf(owner: number, key: string): void {
  forgetOrderOf(owner, key);
  forgetOutfitsOf(owner, key);
  const list = loadDrawingPhotos();
  const mine = list.filter((item) => same(item, owner, key));
  if (mine.length === 0) {
    return;
  }
  mine.forEach((item) => deleteFile(photoFile(owner, key, item.n)));
  save(list.filter((item) => !same(item, owner, key)));
}

/** The account is deleted: every photo of its runs leaves the phone, and
 * their orders and items. */
export function forgetAllPhotosOf(owner: number): void {
  forgetAllOrdersOf(owner);
  forgetAllOutfitsOf(owner);
  const list = loadDrawingPhotos();
  const mine = list.filter((item) => item.owner === owner);
  if (mine.length === 0) {
    return;
  }
  mine.forEach((item) => deleteFile(photoFile(owner, item.key, item.n)));
  save(list.filter((item) => item.owner !== owner));
}

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** What a sync did: everything is as chosen on the API; or something waits,
 * as whatever is sent now would (no network, the API busy); or something of
 * this run alone does (an answer that is not a «no», notNow.ts), and the
 * other runs may go; or the API says that others do not see this run, or
 * that it is not there, and what is left stays on the phone; or the token
 * opens no session any more. */
export type Synced = "done" | "waits" | "this_waits" | "not_seen" | "session_ended";

/**
 * Makes the API's photos of the run `key` those chosen here, right after
 * its drawing went with `visibility`. With "only_me" the API dropped them all:
 * they stay on the phone, to be sent again when the drawing opens to the
 * others. Otherwise each place emptied here is emptied there, then each photo
 * kept here and not there goes. A file the API will never take (not a photo,
 * 422) is let go. One the API fails on waits alone, the photos after it go;
 * after two in a row they wait too (TASK-705). A photo taken off or changed
 * while it goes is as it is after the answer. Once the photos are there, the
 * items tagged on them (TASK-394, outfit/outfitKept.ts). `isCurrent` says
 * whether the choice they follow is still the run's: with another made since,
 * no more go, and one on its way is not taken for sent.
 */
export async function syncPhotos(
  baseUrl: string,
  token: string,
  owner: number,
  key: string,
  visibility: Visibility,
  options: Options = {},
  isCurrent: () => boolean = () => true,
): Promise<Synced> {
  const photos = await syncPhotosOnly(
    baseUrl,
    token,
    owner,
    key,
    visibility,
    options,
    isCurrent,
  );
  return photos === "done"
    ? syncOutfits(baseUrl, token, owner, key, visibility, options, isCurrent)
    : photos;
}

/** The photos of one run in a row that the API may fail on: the others wait
 * for the next round, or each would go up again at every return to the app. */
const MAX_FAILED_IN_A_ROW = 2;

/** The photos the API failed on at their last try, while the app is open: the
 * next time they go after the others, or two it always fails on would keep
 * those from ever going (TASK-705). */
const failedLast = new Set<string>();

function nameOf(item: Pick<PhotoKept, "owner" | "key" | "n">): string {
  return `${item.owner}/${item.key}/${item.n}`;
}

function photoOf(owner: number, key: string, n: number): PhotoKept | undefined {
  return loadDrawingPhotos().find((item) => same(item, owner, key, n));
}

/** Empties the place `n` on the API; null when it is, or no run is there. */
async function emptyPlace(
  baseUrl: string,
  token: string,
  owner: number,
  key: string,
  n: number,
  options: Options,
): Promise<Exclude<Synced, "done"> | null> {
  const outcome = await removeDrawingPhoto(baseUrl, token, key, n, options);
  if (sessionEnded(outcome)) {
    return "session_ended";
  }
  const waits = notNow(outcome);
  if (waits !== null) {
    // Forgotten here, the photo would stay for the others to see.
    return waits === "all_wait" ? "waits" : waits;
  }
  // A photo put in its place meanwhile stays, to be sent.
  save(
    loadDrawingPhotos().filter(
      (other) => !(same(other, owner, key, n) && other.removed === true),
    ),
  );
  return null;
}

async function syncPhotosOnly(
  baseUrl: string,
  token: string,
  owner: number,
  key: string,
  visibility: Visibility,
  options: Options,
  isCurrent: () => boolean,
): Promise<Synced> {
  // The places to empty first: the others still see those photos, and no
  // upload is to hold them (TASK-705).
  const turnOf = (item: PhotoKept) =>
    item.removed === true ? 0 : failedLast.has(nameOf(item)) ? 2 : 1;
  const mine = loadDrawingPhotos()
    .filter((item) => same(item, owner, key))
    .sort((a, b) => turnOf(a) - turnOf(b) || a.n - b.n);
  if (mine.length === 0) {
    return "done";
  }
  if (!isSeen(visibility)) {
    const list = loadDrawingPhotos();
    save(
      list.flatMap((item) =>
        !same(item, owner, key)
          ? [item]
          : item.removed === true
            ? []
            : [{ owner, key, n: item.n, sent: false }],
      ),
    );
    return "done";
  }
  let failed = 0;
  for (const { n } of mine) {
    // As it is now: taken off or changed while another went, it is that.
    const item = photoOf(owner, key, n);
    if (item === undefined || (item.sent && item.removed !== true)) {
      continue;
    }
    if (item.removed === true) {
      const left = await emptyPlace(baseUrl, token, owner, key, n, options);
      if (left === "waits" || left === "session_ended") {
        return left;
      }
      continue;
    }
    if (!isCurrent()) {
      // Hidden, perhaps: no more photos of it are to be seen meanwhile.
      return "this_waits";
    }
    const base64 = readFile(photoFile(owner, key, n));
    if (base64 === null || base64 === "") {
      save(loadDrawingPhotos().filter((other) => !same(other, owner, key, n)));
      continue;
    }
    const outcome = await saveDrawingPhoto(baseUrl, token, key, n, base64, options);
    const now = photoOf(owner, key, n);
    const unchanged =
      now !== undefined &&
      now.removed !== true &&
      readFile(photoFile(owner, key, n)) === base64;
    failedLast.delete(nameOf({ owner, key, n }));
    if (outcome.kind === "ok") {
      failed = 0;
      if (now?.removed === true) {
        // Taken off while it went: the API has it now, and is to let it go.
        const left = await emptyPlace(baseUrl, token, owner, key, n, options);
        if (left === "waits" || left === "session_ended") {
          return left;
        }
      } else if (unchanged && isCurrent()) {
        save(withEntry(loadDrawingPhotos(), { owner, key, n, sent: true }));
      }
      continue;
    }
    if (sessionEnded(outcome)) {
      return "session_ended";
    }
    if (outcome.kind === "api_error" && outcome.code === "invalid_request") {
      if (unchanged) {
        deleteFile(photoFile(owner, key, n));
        save(loadDrawingPhotos().filter((other) => !same(other, owner, key, n)));
      }
      continue;
    }
    if (notNow(outcome) === "all_wait") {
      // No network, or the API busy: whatever is sent now waits.
      return "waits";
    }
    if (isOwnRefusal(outcome)) {
      // The drawing is only the owner's for the API (409), or gone (404).
      return "not_seen";
    }
    failedLast.add(nameOf({ owner, key, n }));
    failed += 1;
    if (failed === MAX_FAILED_IN_A_ROW) {
      return "this_waits";
    }
  }
  // Something is left: one that failed, or put here while the others went.
  return hasPhotosToSend(owner, key) ? "this_waits" : "done";
}

/**
 * The API let go of the photos of the run, their items and the order, as with
 * «Only me», or may have: one sent whose answer was lost, or chosen on
 * another phone. They go again when the run is shown again, at worst twice;
 * marked as sent they would be missing there, with nobody told (TASK-705). A
 * photo taken off stays to be taken off.
 */
export function sendAllAgain(owner: number, key: string): void {
  const list = loadDrawingPhotos();
  const sent = list.filter(
    (item) => same(item, owner, key) && item.sent && item.removed !== true,
  );
  if (sent.length > 0) {
    save(list.map((item) => (sent.includes(item) ? { ...item, sent: false } : item)));
    sent.forEach((item) => outfitToSendAgain(owner, key, item.n));
  }
  if (!hasOrderToSend(owner, key)) {
    const order = orderOnPhone(owner, key);
    if (order !== null) {
      keepOrder(owner, key, order);
    }
  }
}

/** Whether anything is still to go after the choice of the run: a photo, one
 * to take off, the order or the items tagged. */
export function hasRestToSend(owner: number, key: string): boolean {
  return (
    hasPhotosToSend(owner, key) ||
    hasOrderToSend(owner, key) ||
    hasOutfitsToSend(owner, key)
  );
}

/** Whether a photo of the run is still to go, or to be taken off. */
export function hasPhotosToSend(owner: number, key: string): boolean {
  return loadDrawingPhotos().some(
    (item) => same(item, owner, key) && (!item.sent || item.removed === true),
  );
}

/** Whether a photo of the run is still to be taken off on the API. */
export function hasPlaceToEmpty(owner: number, key: string): boolean {
  return loadDrawingPhotos().some(
    (item) => same(item, owner, key) && item.removed === true,
  );
}
