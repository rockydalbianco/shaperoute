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
 * the one last drawn. A photo still on its way would be an empty room. */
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

/** The height of the photo's room at the top of a Story, in the card's
 * points: 290 of its 640, as in the mock-up the user approved (choice 2,
 * part A2b); 1080 × 870 pixels of the picture. The photo fades into the card
 * (`GYM_PHOTO_FADE_FROM`), which is laid over it, not under it as part A2 had
 * it. Written, not worked out from `gymCardHeight` here: `gymShareModel`
 * reaches this file while it is still loading (through `FinishScreen` and
 * `SharePost`), and nothing of it can be read before a function is called. */
export const GYM_STORY_PHOTO_HEIGHT = 290;

/** Where the photo begins to fade into the card's ground, as a share of its
 * height: clear above it, then evenly more of the ground, down to the ground
 * alone at the photo's last line (the mock-up's own, 45 % to 100 %). */
export const GYM_PHOTO_FADE_FROM = 0.45;

/**
 * The light fade at the photo's top (part A2b, confirmed by the
 * Coordinatore on 2026-12-23): who, when and «MuW» are written on the photo
 * in the night's light text, which a pale photo would hide. `share` of the
 * ground at the very top, evenly less down to none `height` points under
 * it: with 0.85 the name and «MuW» keep 3:1 on a white photo, the least
 * a sign is read at (held by a test); the day under the name, in the muted
 * text, does not on a photo that pale. Only a Story with a photo has it.
 */
export const GYM_PHOTO_TOP_FADE = { height: 96, share: 0.85 } as const;

/** How far from the card's top the head (who, when, «MuW») stands over the
 * photo: the mock-up's 22 points. */
export const GYM_STORY_HEAD_TOP = 22;

/** Where the title begins on a Story with a photo, from the card's top: on
 * the part of the photo that is half gone already. The title, the body
 * beside the numbers, four exercises, «+ N more» and the site take 424 of
 * the 428 points under it (`gymPhotoFaceHeight`, held by a test): nothing
 * is taken away from the card to make room for the photo. */
export const GYM_STORY_TITLE_TOP = 212;

/**
 * How much of the card's ground is over the photo `y` points from its top,
 * from 0, the photo alone, to 1, the ground alone: the two fades as
 * `GymShareCard` draws them.
 */
export function photoGroundAt(y: number): number {
  const from = GYM_STORY_PHOTO_HEIGHT * GYM_PHOTO_FADE_FROM;
  const foot = Math.min(1, Math.max(0, (y - from) / (GYM_STORY_PHOTO_HEIGHT - from)));
  const top =
    GYM_PHOTO_TOP_FADE.share *
    Math.min(1, Math.max(0, 1 - y / GYM_PHOTO_TOP_FADE.height));
  // One veil over the other: each takes its share of what the other leaves.
  return 1 - (1 - foot) * (1 - top);
}

/** Where the window on a taller photo stands, as a share of what is cut:
 * nearer the top than the middle, where a face usually is. */
export const GYM_PHOTO_TOP_SHARE = 0.25;

/**
 * Where a photo of `size` is drawn in its room at the top of the Story: as
 * large as it takes to cover the room, never stretched. One wider than the
 * room loses its sides evenly; one taller loses less above than below
 * (`GYM_PHOTO_TOP_SHARE`). Before the photo says its size, the room itself.
 */
export function photoPlace(size: { width: number; height: number } | null): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  const room = { width: GYM_CARD_WIDTH, height: GYM_STORY_PHOTO_HEIGHT };
  if (size === null || !(size.width > 0) || !(size.height > 0)) {
    return { left: 0, top: 0, ...room };
  }
  // The side that fills the room is the room's own, to the point.
  const wider = size.width * room.height > size.height * room.width;
  const width = wider ? (size.width * room.height) / size.height : room.width;
  const height = wider ? room.height : (size.height * room.width) / size.width;
  return {
    left: (room.width - width) / 2,
    top: (room.height - height) * GYM_PHOTO_TOP_SHARE,
    width,
    height,
  };
}
