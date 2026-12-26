import type { LatLon } from "@shaperoute/shared-types";

import { isTrackless } from "../../activities/snow";
import { shareColour, shareInk } from "../../theme/tokens";
import {
  POST_RESULTS,
  postLine,
  type PostResult,
  type PostRun,
  resultName,
  resultValue,
} from "../postRun";
import type { Box } from "../trackPhotoFrame";
import { DAY, NIGHT } from "../videoStyle";

/**
 * The ready looks of an activity's picture for Instagram (TASK-699,
 * ADR-0508): «Night map», the line on the dark map; «Photo», the runner's
 * photo whole, the line on it and the distance large; «Print», the line in
 * black on a quiet light map, as a print to hang. Each in the 9:16 of a
 * Story and in the 4:5 of a post; and «Yellow», the ground of the poster the
 * page always had (`PostImage`), laid out as the others (part A2).
 */
export type ShareLook = "night" | "photo" | "print" | "yellow";

export const SHARE_LOOKS: readonly ShareLook[] = ["night", "photo", "print", "yellow"];

export type LookFormat = "story" | "post";

/** A picture's height for its width: Instagram's Story and tall post. */
export const LOOK_RATIO: Readonly<Record<LookFormat, number>> = {
  story: 16 / 9,
  post: 5 / 4,
};

/**
 * What Instagram may lay over a Story, as shares of its height: the name at
 * the top, the answer field at the foot (250 and 340 of 1920 pixels). The
 * words and the line stay out of both; the map and the photo do not. A post
 * has nothing over it, only a margin.
 */
export const STORY_CLEAR = { top: 250 / 1920, bottom: 340 / 1920 } as const;

/** The dark or light sheet between a map or a photo and the words: whole
 * over the words, then fading out towards the line. */
export type Veil = { whole: Box; fade: Box };

/** Where each part of a look goes, in points, for a picture `width` wide. */
export type LookFrame = {
  width: number;
  height: number;
  /** The margin at both sides of the words. */
  side: number;
  /** The mark and «@name». */
  headTop: number;
  titleTop: number;
  /** Where the line is drawn; the map's camera frames the same box. */
  drawing: Box;
  /** The room kept free inside `drawing` for the line's own width. */
  pad: number;
  line: number;
  /** The numbers, or the print's caption. */
  numbersTop: number;
  /** The map's credit, the last line. */
  creditTop: number;
  top: Veil;
  bottom: Veil;
};

/** Every size of a look, as shares of the picture's width. */
export const LOOK_SIZE = {
  side: 0.075,
  mark: 0.07,
  name: 0.045,
  title: 0.07,
  printTitle: 0.1,
  label: 0.034,
  value: 0.062,
  distance: 0.21,
  unit: 0.075,
  beside: 0.045,
  caption: 0.036,
  credit: 0.03,
} as const;

/** A line of words, as a multiple of its size. */
export const LOOK_LINE = 1.2;

type Tops = {
  head: number;
  title: number;
  drawing: number;
  drawingEnd: number;
  numbers: number;
  credit: number;
};

/** The tops, as shares of the picture's width. «Print» has its title where
 * the others have the mark, and «Photo» no title and no credit, so its line
 * and its distance are larger. */
const TOPS: Readonly<Record<LookFormat, Readonly<Record<ShareLook, Tops>>>> = {
  story: {
    night: {
      head: 0.245,
      title: 0.335,
      drawing: 0.53,
      drawingEnd: 1.18,
      numbers: 1.235,
      credit: 1.395,
    },
    photo: {
      head: 0.245,
      title: 0.335,
      drawing: 0.38,
      drawingEnd: 1.14,
      numbers: 1.185,
      credit: 1.42,
    },
    print: {
      head: 0.245,
      title: 0.26,
      drawing: 0.53,
      drawingEnd: 1.18,
      numbers: 1.235,
      credit: 1.395,
    },
    yellow: {
      head: 0.245,
      title: 0.335,
      drawing: 0.53,
      drawingEnd: 1.18,
      numbers: 1.235,
      credit: 1.395,
    },
  },
  post: {
    night: {
      head: 0.06,
      title: 0.145,
      drawing: 0.335,
      drawingEnd: 0.965,
      numbers: 1.005,
      credit: 1.165,
    },
    photo: {
      head: 0.06,
      title: 0.145,
      drawing: 0.18,
      drawingEnd: 0.9,
      numbers: 0.94,
      credit: 1.19,
    },
    print: {
      head: 0.06,
      title: 0.07,
      drawing: 0.335,
      drawingEnd: 0.965,
      numbers: 1.005,
      credit: 1.165,
    },
    yellow: {
      head: 0.06,
      title: 0.145,
      drawing: 0.335,
      drawingEnd: 0.965,
      numbers: 1.005,
      credit: 1.165,
    },
  },
};

/** How thick the line is, as a share of the width: the print's is a pen's. */
const LINE: Readonly<Record<ShareLook, number>> = {
  night: 0.016,
  photo: 0.018,
  print: 0.01,
  yellow: 0.02,
};

/** How far a veil fades into the drawing, as a share of the width. */
const FADE = 0.16;

export function lookFrame(
  look: ShareLook,
  format: LookFormat,
  width: number,
): LookFrame {
  // Whole points: a hair of the map would show between two parts of a veil.
  const at = (share: number) => Math.round(share * width);
  const height = Math.round(width * LOOK_RATIO[format]);
  const tops = TOPS[format][look];
  const line = width * LINE[look];
  const topEnd = at(look === "photo" ? tops.title : tops.drawing);
  const bottomFrom = at(tops.numbers - 0.03);
  const fade = at(FADE);
  return {
    width,
    height,
    side: width * LOOK_SIZE.side,
    headTop: at(tops.head),
    titleTop: at(tops.title),
    drawing: {
      left: at(LOOK_SIZE.side),
      top: at(tops.drawing),
      width: width - 2 * at(LOOK_SIZE.side),
      height: at(tops.drawingEnd) - at(tops.drawing),
    },
    pad: line * 2,
    line,
    numbersTop: at(tops.numbers),
    creditTop: at(tops.credit),
    top: {
      whole: { left: 0, top: 0, width, height: topEnd },
      fade: { left: 0, top: topEnd, width, height: fade },
    },
    bottom: {
      whole: { left: 0, top: bottomFrom, width, height: height - bottomFrom },
      fade: { left: 0, top: bottomFrom - fade, width, height: fade },
    },
  };
}

export type LookColours = {
  ground: string;
  ink: string;
  muted: string;
  line: string;
  /** Under the line, a little wider, so it reads over streets and photos. */
  edge: string;
  /** How much of the ground a veil is, where it is whole. */
  veil: number;
  /** How much of the ground lies on the whole map: the print's is quiet. */
  wash: number;
};

/** A look's colours, the same in every tone of the app: the picture is for
 * whoever sees it. */
export const LOOK_COLOURS: Readonly<Record<ShareLook, LookColours>> = {
  night: {
    ground: NIGHT.background,
    ink: NIGHT.text,
    muted: NIGHT.textMuted,
    line: shareColour.yellow.vivid,
    edge: NIGHT.background,
    veil: 0.85,
    wash: 0,
  },
  photo: {
    ground: shareInk.dark,
    ink: shareInk.light,
    muted: shareInk.light,
    line: shareColour.yellow.vivid,
    edge: shareInk.dark,
    veil: 0.6,
    wash: 0,
  },
  print: {
    ground: DAY.background,
    ink: shareInk.dark,
    muted: shareInk.dark,
    line: shareInk.dark,
    edge: DAY.background,
    veil: 0.85,
    wash: 0.4,
  },
  yellow: {
    ground: shareColour.yellow.vivid,
    ink: shareInk.dark,
    muted: shareInk.dark,
    line: shareInk.dark,
    edge: shareColour.yellow.vivid,
    veil: 0,
    wash: 0,
  },
};

/** The line a look draws: the whole track (ADR-0330); empty without one. */
export function lookLine(run: PostRun): LatLon[] {
  return isTrackless(run.activity) ? [] : postLine(run.track);
}

/** Whether `run` can have the looks: they are made around its line. */
export function hasLooks(run: PostRun): boolean {
  return lookLine(run).length > 0;
}

export type LookNumber = { key: PostResult; name: string; value: string };

/** The numbers chosen that the run has, in the post's order. */
export function lookNumbers(
  run: PostRun,
  shown: readonly PostResult[] = POST_RESULTS,
): LookNumber[] {
  return POST_RESULTS.flatMap((key) => {
    const value = shown.includes(key) ? resultValue(run, key) : null;
    return value === null ? [] : [{ key, name: resultName(key), value }];
  });
}

/** «5.30 km» as its number and its unit, for the photo's large distance. */
export function splitUnit(value: string): { number: string; unit: string } {
  const at = value.lastIndexOf(" ");
  return at < 0
    ? { number: value, unit: "" }
    : { number: value.slice(0, at), unit: value.slice(at + 1) };
}
