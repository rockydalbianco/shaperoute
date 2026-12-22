import { t } from "../i18n";
import { itemsOf } from "../social/composer/postOrder";
import { GYM_CARD_WIDTH, type GymShareFormat } from "./gymShareModel";

/**
 * The photo at the top of the «Story» shared of a workout at the gym
 * (TASK-669 part A2, ADR-0487, the user's «Sì, così», 2026-12-22): the first
 * photo of its post, or one chosen from the phone with «Change photo» /
 * «Add photo», which stays on the phone. «Post» has none. Only functions
 * here; `GymShareCard.tsx` draws the photo and `share/SharePost.tsx` finds
 * it.
 */

/** What an `Image` shows of a photo: its address, and for one on the API
 * the headers it is read with (`PhotoShown["source"]` of the posts' door). */
export type GymSharePhoto = { uri: string; headers?: Record<string, string> };

/** A photo of the post in its place, as the posts' door gives it. */
type PostPhoto = { n: number; source: GymSharePhoto };

/**
 * The first photo of a post: the first in the post's own order (TASK-348),
 * not the one in the lowest place; without an order, by place. Null for a
 * post without photos.
 */
export function firstPostPhoto(
  photos: readonly PostPhoto[],
  order: readonly string[] | null | undefined,
): GymSharePhoto | null {
  const first = itemsOf(
    order,
    photos.map((photo) => photo.n),
  ).find((item) => item.kind === "photo");
  if (first === undefined || first.kind !== "photo") {
    return null;
  }
  return photos.find((photo) => photo.n === first.n)?.source ?? null;
}

/**
 * The post's photo the Story can still show: the first of `photos`, given
 * in the order they are wanted, that was not given up (`gone`: it did not
 * open, or did not come in time).
 */
export function photoLeft(
  photos: readonly (GymSharePhoto | null | undefined)[],
  gone: readonly string[],
): GymSharePhoto | null {
  for (const photo of photos) {
    if (photo !== null && photo !== undefined && !gone.includes(photo.uri)) {
      return photo;
    }
  }
  return null;
}

/** The photo a format shows: on a Story the one chosen from the phone, else
 * the post's; none on a post (the user's choice 4). */
export function storyPhotoOf(
  format: GymShareFormat,
  chosen: GymSharePhoto | null,
  post: GymSharePhoto | null,
): GymSharePhoto | null {
  return format === "story" ? (chosen ?? post) : null;
}

/** Whether the picture can be taken: it has no photo, or the one it has is
 * the one last drawn. A photo still on its way would be an empty band. */
export function photoDrawn(photo: GymSharePhoto | null, drawn: string | null): boolean {
  return photo === null || photo.uri === drawn;
}

/** How long «Share» waits for the Story's photo, at most: after it the
 * photo is given up and the Story is the one without (the Coordinatore's
 * condition: «Share» never stays held). */
export const GYM_PHOTO_WAIT_MS = 6000;

/** The name of the tool under the Story: it changes the photo, or adds one
 * when the Story has none. Both texts are older than this task. */
export function photoToolName(has: boolean): string {
  return has ? t("Change photo") : t("Add photo");
}

/** The height the photo takes at the top of a Story, in the card's points:
 * what a Story has more than a post (640 − 450, held by a test), so that
 * under it the card is the «Post» itself. 1080 × 570 pixels of the picture.
 * Written, not worked out from `gymCardHeight` here: `gymShareModel` reaches
 * this file while it is still loading (through `FinishScreen` and
 * `SharePost`), and nothing of it can be read before a function is called. */
export const GYM_STORY_PHOTO_HEIGHT = 190;

/** The format the card is drawn in: under a photo a Story has a post's room. */
export function gymCardFace(format: GymShareFormat, photo: boolean): GymShareFormat {
  return format === "story" && photo ? "post" : format;
}

/** Where the window on a taller photo stands, as a share of what is cut:
 * nearer the top than the middle, where a face usually is. */
export const GYM_PHOTO_TOP_SHARE = 0.25;

/**
 * Where a photo of `size` is drawn in its band at the top of the Story: as
 * large as it takes to cover the band, never stretched. One wider than the
 * band loses its sides evenly; one taller loses less above than below
 * (`GYM_PHOTO_TOP_SHARE`). Before the photo says its size, the band itself.
 */
export function photoPlace(size: { width: number; height: number } | null): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  const band = { width: GYM_CARD_WIDTH, height: GYM_STORY_PHOTO_HEIGHT };
  if (size === null || !(size.width > 0) || !(size.height > 0)) {
    return { left: 0, top: 0, ...band };
  }
  // The side that fills the band is the band's own, to the point.
  const wider = size.width * band.height > size.height * band.width;
  const width = wider ? (size.width * band.height) / size.height : band.width;
  const height = wider ? band.height : (size.height * band.width) / size.width;
  return {
    left: (band.width - width) / 2,
    top: (band.height - height) * GYM_PHOTO_TOP_SHARE,
    width,
    height,
  };
}
