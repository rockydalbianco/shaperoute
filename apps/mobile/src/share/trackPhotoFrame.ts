import type { LatLon } from "@shaperoute/shared-types";

import { isTrackless } from "../activities/snow";
import { postLine, type PostResult, type PostRun, resultValue } from "./postRun";
import type { PostThickness } from "./postStyle";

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

/** How thick the line is on the photo, for each choice of «Line» (TASK-529):
 * «Medium» is the line the photo always had. */
const PHOTO_LINE: Record<PostThickness, number> = {
  thin: 0.008,
  medium: 0.012,
  thick: 0.02,
};

/** The same on the sticker, thicker: Instagram shows it small at first. */
const STICKER_LINE: Record<PostThickness, number> = {
  thin: 0.013,
  medium: 0.02,
  thick: 0.032,
};

export function trackPhotoFrame(
  width: number,
  thickness: PostThickness = "medium",
): TrackPhotoFrame {
  const height = width * TRACK_PHOTO_RATIO;
  const side = width * 0.06;
  const topBand: Box = { left: 0, top: 0, width, height: height * 0.12 };
  const bottomBand: Box = {
    left: 0,
    top: height * 0.78,
    width,
    height: height * 0.22,
  };
  const line = Math.max(MIN_LINE, width * PHOTO_LINE[thickness]);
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

export function stickerFrame(
  width: number,
  thickness: PostThickness = "medium",
): StickerFrame {
  const height = width * STICKER_RATIO;
  // Thicker than on a photo: Instagram shows the sticker small at first.
  const line = Math.max(MIN_LINE, width * STICKER_LINE[thickness]);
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

/** The numbers the photo and the sticker show when they open: the
 * distance and the time, as TASK-525 made them. */
export const TRACK_PHOTO_RESULTS: readonly PostResult[] = ["distance", "time"];

/** The numbers chosen, as the post writes them, in the post's order; null
 * when none has a value. */
export function trackPhotoNumbers(
  run: PostRun,
  results: readonly PostResult[] = TRACK_PHOTO_RESULTS,
): string | null {
  const parts = results
    .map((result) => (result === "time" ? timeOf(run) : resultValue(run, result)))
    .filter((part): part is string => part !== null);
  return parts.length === 0 ? null : parts.join(" · ");
}

/** A run with no time told has none on the photo, rather than «0:00». */
function timeOf(run: PostRun): string | null {
  return run.durationMs > 0 ? resultValue(run, "time") : null;
}

/**
 * Where the runner put the line on the photo (TASK-529 part B2): how far its
 * middle moved from where the photo puts it, as a share of the picture's
 * width and height, and how much larger or smaller it is.
 */
export type TrackPlace = { dx: number; dy: number; scale: number };

/** The line where the photo puts it, at its size. */
export const FIRST_PLACE: TrackPlace = { dx: 0, dy: 0, scale: 1 };

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 1.6;

/** One step of VoiceOver's «Move» and «Bigger»: a twentieth, a tenth. */
export const MOVE_STEP = 0.05;
export const SCALE_STEP = 0.1;

/** Where the line's middle is when nobody moved it, as a share of the
 * picture's height (the middle of `drawing`). */
const MIDDLE_Y = 0.18 + 0.56 / 2;

/** A place kept inside the picture: the line's middle never leaves it, and
 * its size stays between half and 1.6 times its own. */
export function keptPlace(place: TrackPlace): TrackPlace {
  return {
    dx: clamp(place.dx, -0.5, 0.5),
    dy: clamp(place.dy, -MIDDLE_Y, 1 - MIDDLE_Y),
    scale: clamp(place.scale, MIN_SCALE, MAX_SCALE),
  };
}

/** The place after a finger moved `x`, `y` points on a picture `width` by
 * `height`, from where it was when the finger touched. */
export function dragged(
  from: TrackPlace,
  x: number,
  y: number,
  width: number,
  height: number,
): TrackPlace {
  return keptPlace({ ...from, dx: from.dx + x / width, dy: from.dy + y / height });
}

/** The place after two fingers moved apart by `ratio` (2: twice as far). */
export function pinched(from: TrackPlace, ratio: number): TrackPlace {
  return keptPlace({ ...from, scale: from.scale * ratio });
}

/** Where the line is drawn on the photo, once the runner placed it. */
export function placedDrawing(frame: TrackPhotoFrame, place: TrackPlace): Box {
  const { drawing } = frame;
  const width = drawing.width * place.scale;
  const height = drawing.height * place.scale;
  const middleX = drawing.left + drawing.width / 2 + place.dx * frame.width;
  const middleY = drawing.top + drawing.height / 2 + place.dy * frame.height;
  return { left: middleX - width / 2, top: middleY - height / 2, width, height };
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/**
 * Whether the photo can be made of `run` by `username`: it needs a line to
 * draw and a name to write (the user's choice of 2026-11-28: the owner's
 * name is always on it). Without an account, no name, no photo.
 */
export function canMakeTrackPhoto(run: PostRun, username: string | null): boolean {
  return username !== null && username.trim() !== "" && trackPhotoLine(run).length > 1;
}
