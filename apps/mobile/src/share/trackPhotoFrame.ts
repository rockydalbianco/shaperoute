import type { LatLon } from "@shaperoute/shared-types";

import { isTrackless } from "../activities/snow";
import { postLine, type PostRun, resultValue } from "./postRun";

/**
 * The photo with the yellow line on it, shared outside the app (TASK-525,
 * ADR-0422): a photo of the runner's own, the line of the run over it, the
 * name of whoever ran it, the distance and the time, and the MuW mark. It is
 * made on the phone and leaves it only inside the picture shared.
 */

/** The picture is 9:16, the shape of a Story. */
export const TRACK_PHOTO_RATIO = 16 / 9;

/** A box inside the picture, in points from its top left corner. */
export type Box = { left: number; top: number; width: number; height: number };

/** Where each part of the picture goes, for a picture `width` wide. */
export type TrackPhotoFrame = {
  width: number;
  height: number;
  /** The margin of the picture's edges. */
  side: number;
  /** The darker band behind the mark, at the top. */
  topBand: Box;
  /** The darker band behind the name and the numbers, at the bottom. */
  bottomBand: Box;
  /** Where the line is drawn, between the two bands. */
  drawing: Box;
  /** The space kept free inside `drawing`, so the line's ends show whole. */
  pad: number;
  /** How thick the yellow line is; its dark edge is twice as thick. */
  line: number;
  markSize: number;
  nameSize: number;
  numbersSize: number;
};

/** Never thinner than this: a thin line is lost on a busy photo. */
export const MIN_LINE = 3;

export function trackPhotoFrame(width: number): TrackPhotoFrame {
  const height = width * TRACK_PHOTO_RATIO;
  const side = width * 0.06;
  const topBand: Box = { left: 0, top: 0, width, height: height * 0.12 };
  const bottomBand: Box = {
    left: 0,
    top: height * 0.78,
    width,
    height: height * 0.22,
  };
  const line = Math.max(MIN_LINE, width * 0.012);
  return {
    width,
    height,
    side,
    topBand,
    bottomBand,
    drawing: {
      left: width * 0.12,
      top: height * 0.18,
      width: width * 0.76,
      height: height * 0.56,
    },
    pad: line * 2,
    line,
    markSize: width * 0.07,
    nameSize: width * 0.065,
    numbersSize: width * 0.05,
  };
}

/**
 * The sticker (TASK-525, the user's choice of 2026-12-02): the line alone,
 * with the owner's «@name» and the numbers under it, on nothing. Shared as
 * a PNG with a clear ground, it is pasted on a photo of an Instagram Story
 * as a layer the runner moves and sizes there. A little taller than wide.
 */
export const STICKER_RATIO = 1.25;

export type StickerFrame = {
  width: number;
  height: number;
  /** Where the line is drawn, at the top. */
  drawing: Box;
  pad: number;
  line: number;
  /** Where the words begin, under the line. */
  wordsTop: number;
  nameSize: number;
  numbersSize: number;
};

export function stickerFrame(width: number): StickerFrame {
  const height = width * STICKER_RATIO;
  // Thicker than on a photo: Instagram shows the sticker small at first.
  const line = Math.max(MIN_LINE, width * 0.02);
  return {
    width,
    height,
    drawing: { left: 0, top: 0, width, height: width },
    pad: line * 2,
    line,
    wordsTop: width * 1.02,
    nameSize: width * 0.085,
    numbersSize: width * 0.065,
  };
}

/** The line the photo draws: the whole track, as the post's (ADR-0330). */
export function trackPhotoLine(run: PostRun): LatLon[] {
  return isTrackless(run.activity) ? [] : postLine(run.track);
}

/** Who ran it, as the photo writes it: «@name», never without it. */
export function ownerName(username: string): string {
  return `@${username.trim()}`;
}

/** The distance and the time of the run, as the post writes them; null when
 * it has neither. */
export function trackPhotoNumbers(run: PostRun): string | null {
  const parts = [resultValue(run, "distance"), timeOf(run)].filter(
    (part): part is string => part !== null,
  );
  return parts.length === 0 ? null : parts.join(" · ");
}

/** A run with no time told has none on the photo, rather than «0:00». */
function timeOf(run: PostRun): string | null {
  return run.durationMs > 0 ? resultValue(run, "time") : null;
}

/**
 * Whether the photo can be made of `run` by `username`: it needs a line to
 * draw and a name to write (the user's choice of 2026-11-28: the owner's
 * name is always on it). Without an account, no name, no photo.
 */
export function canMakeTrackPhoto(run: PostRun, username: string | null): boolean {
  return username !== null && username.trim() !== "" && trackPhotoLine(run).length > 1;
}
