import { t } from "../i18n";
import { HEART_BOX, HEART_POINTS, heartHeight } from "../intro/heartLine";
import {
  lengthOf,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_SECONDS,
  VIDEO_WIDTH,
  type ColorRole,
  type VideoColors,
  type VideoOp,
  type VideoScene,
} from "../share/videoScene";
import { NIGHT } from "../share/videoStyle";
import { GYM } from "../sports/gym";
import { font, radius, space } from "../theme/tokens";
import { HERO_HALO_SHARE } from "../ui/HeroCard";
import { minutesText } from "../units/duration";
import { type Part, partsOf, type Shade } from "./figureParts";
import {
  type GymShareCardModel,
  type GymShareFormat,
  type GymShareNumber,
  type GymShareRow,
  moreLabel,
} from "./gymShareModel";
import { FRAMES, MOVE_BOX, moveOf } from "./moves";
import { BODY_BOX, MUSCLE_ZONES, type Shape } from "./MuscleMap";
import { type BodySide, type Muscle, MUSCLE_SIDE, type Worked } from "./muscles";

/**
 * The video of a workout at the gym (TASK-669 part B1, ADR-0487, the user's
 * «vorrei metterlo su Instagram con tutte le varie animazioni», 2026-12-22),
 * as what to draw in each of its pictures: the logo's heart draws itself
 * over the title; then the card shared of the workout builds itself (who
 * and when, the body with the muscles worked lighting one at a time, the
 * Feed's numbers climbing, the exercises coming in one under the other,
 * each figure doing its move, the best set on the yellow); then the heart
 * again with `getmuw.app`. Twelve seconds, 9 wide and 16 tall, always on
 * the night's palette, as the card (`GymShareCard`).
 *
 * It shows what the card shows and nothing else: it is made from the card's
 * own model (`gymShareCard`), so with «Show exercises» off it has the time
 * and the heart rate alone, the heart rate only when the post shows it, and
 * never a muscle, an exercise, a kilogram or a kcal the post does not show.
 * No «New level», no photo, no «Made with MuW» (the user's choices 3, 4, 7
 * and 8).
 *
 * It is a `VideoScene` as a run's video is (`share/videoScene.ts`), made
 * only of what the hidden page already draws (`share/videoPage.ts`):
 * squares, lines, dots and words. So the page is not touched, nothing
 * native and no library is added, and what the video shows is decided, and
 * tested, here. Only functions: the same workout gives the same pictures.
 * No page uses it yet (part B2).
 *
 * A page has no Views, so what the card draws with turned Views is drawn
 * again from the same numbers. The page's lines are round at their ends and
 * where they bend: a block as round as it is wide is one thick line, any
 * other turned block is the line around it, shrunk by its corner, and a
 * hollow one the line along its edge. The exercises' figures come from
 * `partsOf` (`figureParts.ts`), as the app's own.
 */

/** The file the video is written to, in the cache folder. */
export const GYM_VIDEO_FILE = "MuW-gym.mp4";

/** The card the video builds: a Story's, without a photo. Whoever makes the
 * video asks `gymShareCard` for this format. */
export const GYM_VIDEO_FORMAT: GymShareFormat = "story";

/** The pixels of the video in a point of the card: the card is laid out 360
 * points wide and 640 tall (`GYM_CARD_WIDTH`, `gymCardHeight`), a third of
 * the video. A number of our own, held to those by a test: `gymShareModel`
 * may still be loading when this file does. */
export const GYM_VIDEO_POINT = 3;

/** A workout to make a video of. */
export type GymVideo = {
  /** Whose workout it is: the account's name. */
  name: string;
  /** Its day, as the card writes it; "" when nobody knows it. */
  day: string;
  /** The post's title; null without one: the video says «Gym». */
  title: string | null;
  /** What the card shows, in `GYM_VIDEO_FORMAT` (`gymShareCard`). */
  card: GymShareCardModel;
  /** The workout's seconds, for its time to climb. */
  durationS: number;
};

/**
 * The colours of the video: the card's, from the night's palette, whatever
 * tone the phone is in. The first nine are the roles every video has; the
 * others are the card's own: its grounds and edges, the muscles, and each
 * number in the Feed's colour (the user's «Sì, come il Feed», 2026-12-23).
 */
export const GYM_VIDEO_COLORS = {
  paper: NIGHT.background,
  ink: NIGHT.text,
  muted: NIGHT.textMuted,
  faint: NIGHT.textFaint,
  accent: NIGHT.accent,
  onAccent: NIGHT.onAccent,
  dot: NIGHT.text,
  line: NIGHT.accent,
  scrim: NIGHT.scrim,
  surface: NIGHT.surface,
  raised: NIGHT.surfaceRaised,
  border: NIGHT.border,
  strong: NIGHT.borderStrong,
  muscle: NIGHT.muscle,
  time: NIGHT.readiness.easy,
  energy: NIGHT.energy,
  lifted: NIGHT.readiness.train,
  heart: NIGHT.readiness.heart,
} as const satisfies VideoColors & Record<string, string>;

/** A colour of the video, by the name an op asks for it with. */
export type GymVideoRole = Exclude<keyof typeof GYM_VIDEO_COLORS, "scrim">;

/**
 * A role of this video as an op carries it. The page draws an op in
 * `scene.colors[its role]`, whatever the role is called (`colorOf` in
 * `videoPage.ts`), so the card's own colours go in the scene beside the
 * roles every video has, and neither the page nor the run's video is
 * touched. `ColorRole` names only those: this is the one place that says a
 * role of ours is one, and a test holds the page to it.
 */
function paint(role: GymVideoRole): ColorRole {
  return role as ColorRole;
}

/** A figure's shades as `ExerciseFigure` and the card have them. */
const SHADE_ROLE: Readonly<Record<Shade, GymVideoRole>> = {
  frame: "strong",
  pad: "border",
  cable: "muted",
  plate: "strong",
  near: "ink",
  far: "faint",
  load: "accent",
};

/**
 * When each thing comes, in seconds: the mock-up the user approved
 * (`out/TASK-669/proposta.html`, ten seconds), with the two seconds more of
 * the real video given to the numbers and to the logo (the user's «Sì, 12
 * secondi»). A pair is when it starts and when it is whole.
 */
export const GYM_VIDEO_S = {
  /** The opening: the heart is drawn, the title and who it is come up. */
  heart: [0.1, 1.1],
  title: [0.5, 1.0],
  sub: [0.8, 1.3],
  openingGoes: [1.5, 1.9],
  /** The card. */
  card: [1.7, 2.1],
  head: [1.8, 2.2],
  cardTitle: [1.9, 2.3],
  /** The first body; the next one this much later, each taking this long. */
  bodies: 2.1,
  bodyStep: 0.15,
  bodyTakes: 0.5,
  /** The first muscle; the next ones this much later, or sooner when they
   * are many: the last starts by `musclesLast`. */
  muscles: 2.7,
  muscleStep: 0.28,
  muscleTakes: 0.35,
  musclesLast: 4.1,
  /** The numbers come, then climb. */
  numbers: 4.3,
  numberStep: 0.1,
  numberTakes: 0.4,
  count: [4.4, 6.9],
  /** The exercises, one after the other, then «+ N more» and the site. */
  rows: 7.0,
  rowStep: 0.3,
  rowTakes: 0.45,
  lastTakes: 0.4,
  footAfter: 0.2,
  cardGoes: [9.5, 9.9],
  /** The ending: the logo comes, grows a little and stays. */
  ending: [9.7, 10.1],
  endingGrown: 10.4,
  /** With the exercises hidden there is no body and no list to wait for:
   * the numbers come right after the dumbbell. */
  shortNumbers: 2.9,
  shortCount: [3.0, 5.5],
} as const;

// The card's places (`GymShareCard`, a Story without a photo), in points.
const PAD = space.xl;
const GAP = space.lg;
const AVATAR = 36;
const BODY = 144;
const DUMBBELL = 96;
const FIGURE = 28;
const FIGURE_BOX = 34;
const ROW_PAD = space.xs + 1;
const ROW = FIGURE_BOX + 2 * ROW_PAD;
const SET_PAD = 2;
/** How far a thing comes up as it appears, and an exercise from the side. */
const RISE = 14;
const SLIDE = 40;
/** The halo at the top of the card: its middle and how round, as shares of
 * the width (`GymShareCard`'s, which are `HeroCard`'s). */
const HALO = { x: 0.85, y: 0, r: 0.35 } as const;
/** The app's badge (`intro/HeartBadge`), as shares of its square: the heart
 * in it, the corner, the line, the start dot and its ring. */
const LOGO = {
  heart: 0.68,
  corner: 0.22,
  line: 1 / 16,
  dot: 1 / 6,
  ring: 1 / 24,
} as const;
/** The heart of the opening and of the ending: its width, of the video's,
 * and its line, of its own width (the mock-up's). */
const BIG_HEART = 1 / 3;
const BIG_HEART_LINE = 0.046;
/** How small the ending comes in, before it grows whole. */
const ENDING_FROM = 0.92;
/** A muscle lighting: it starts this small and passes its size by this
 * much on the way (the mock-up's). */
const POP_FROM = 0.6;
const POP_OVER = 0.25;
/** The dumbbell, in a square of side 1: a bar and two plates a side, each
 * as x or y, then how thick. The app's own sign is a picture, and a page
 * draws none. */
const BELL = {
  bar: { from: 0.14, to: 0.86, width: 0.07 },
  inner: { x: 0.3, half: 0.27, width: 0.11 },
  outer: { x: 0.17, half: 0.16, width: 0.09 },
} as const;

/** A line of words is this many times its letters' size: the page's own. */
const LINE = 1.2;
/** A line drawn whole: further than any is long. */
const WHOLE = 100_000;
/** Two places closer than this, in pixels, are one. */
const NEAR = 0.05;
/** The pieces a corner's quarter turn is drawn with. */
const ARC = 5;
/** A block's rings come this close, in corners: they overlap a little. */
const RING_STEP = 1.6;
/** The sharpest corner a turned block is drawn with, of its short side. */
const SHARPEST = 1 / 8;

const HEART_PATH = 0;

/** A text style of the tokens (`font.title`, `font.detail`…). */
type Type = {
  readonly fontSize: number;
  readonly fontWeight: string;
  readonly lineHeight: number;
  readonly letterSpacing?: number;
};

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Slowing down as it arrives: the mock-up's. */
function ease(u: number): number {
  return 1 - (1 - u) ** 3;
}

/** Where `time` is from `from` to `to`, eased, from 0 to 1. */
function span(time: number, from: number, to: number): number {
  return ease(Math.min(1, Math.max(0, (time - from) / (to - from))));
}

/**
 * How wide `text` is at most, in letters' sizes. A scene cannot measure
 * its words (the page does, later), so where a place depends on a width
 * (a set on its pill, «MuW» against the right edge, a number that must fit
 * its cell) it is counted from the letters, generously: a little room too
 * much, never a word cut.
 */
export function emsOf(text: string): number {
  let ems = 0;
  for (const letter of Array.from(text)) {
    if (/\s/.test(letter)) {
      ems += 0.3;
    } else if (/[0-9]/.test(letter)) {
      ems += 0.64;
    } else if (/[mwMW]/.test(letter)) {
      ems += 0.92;
    } else if (/[iIjl.,:;·'’!|]/.test(letter)) {
      ems += 0.32;
    } else if (letter !== letter.toLowerCase()) {
      ems += 0.72;
    } else {
      ems += 0.6;
    }
  }
  return ems;
}

/** The size, in points, at which `text` fits `width` points: `size`, or
 * less for long words. */
function fitted(text: string, size: number, width: number): number {
  return Math.min(size, width / Math.max(1, emsOf(text)));
}

/**
 * One of the card's numbers `share` of its way up, from 0 to 1: the time in
 * the app's own words, the others with their figure counted up, whole, in
 * the words the card writes them with. At the end it is the card's own.
 */
export function climbing(
  number: GymShareNumber,
  share: number,
  durationS: number,
): string {
  if (share >= 1) {
    return number.value;
  }
  const part = Math.max(0, share);
  if (number.key === "time") {
    return minutesText(durationS * part);
  }
  return number.value.replace(/\d+(?:[.,]\d+)?/, (figure) =>
    String(Math.round(Number(figure.replace(",", ".")) * part)),
  );
}

/** A muscle the video lights. */
export type LitMuscle = {
  muscle: Muscle;
  side: BodySide;
  /** Filled, as a main muscle; outlined, as one that helps. */
  main: boolean;
};

/**
 * The muscles worked in the order they light: the front of the body, then
 * its back, on each the main ones before those that help.
 */
export function litMuscles(worked: Worked): LitMuscle[] {
  const sides: readonly BodySide[] = ["front", "back"];
  return sides.flatMap((side) => [
    ...worked.primary
      .filter((muscle) => MUSCLE_SIDE[muscle] === side)
      .map((muscle) => ({ muscle, side, main: true })),
    ...worked.secondary
      .filter((muscle) => MUSCLE_SIDE[muscle] === side)
      .map((muscle) => ({ muscle, side, main: false })),
  ]);
}

/** When the things of a workout's video come, in seconds. */
export type GymVideoPlan = {
  /** Each muscle, in the order of `litMuscles`; none without a body. */
  muscles: number[];
  /** Each number, in the card's order. */
  numbers: number[];
  /** From when to when the numbers climb. */
  count: readonly [number, number];
  /** Each exercise. */
  rows: number[];
  /** «+ N more», and the site with the logo. */
  more: number;
  foot: number;
};

/** When each thing of `card` comes into its video. */
export function gymVideoPlan(card: GymShareCardModel): GymVideoPlan {
  const S = GYM_VIDEO_S;
  const numbers = (from: number) =>
    card.numbers.map((_, index) => round3(from + index * S.numberStep));
  if (!card.exercises) {
    return {
      muscles: [],
      numbers: numbers(S.shortNumbers),
      count: S.shortCount,
      rows: [],
      more: round3(S.shortCount[1] + S.footAfter),
      foot: round3(S.shortCount[1] + S.footAfter),
    };
  }
  const lit = card.worked === null ? [] : litMuscles(card.worked);
  const step =
    lit.length > 1
      ? Math.min(S.muscleStep, (S.musclesLast - S.muscles) / (lit.length - 1))
      : 0;
  const more = S.rows + card.rows.length * S.rowStep;
  return {
    muscles: lit.map((_, index) => round3(S.muscles + index * step)),
    numbers: numbers(S.numbers),
    count: S.count,
    rows: card.rows.map((_, index) => round3(S.rows + index * S.rowStep)),
    more: round3(more),
    foot: round3(more + S.footAfter),
  };
}

/** A block of the picture: its middle, its sides, its corners' radius and
 * how many degrees it is turned clockwise, in pixels. */
export type Box = {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  turn: number;
};

/** A block of a body drawn `scale` pixels a unit with its top left corner
 * at `left`, `top`. */
function boxOf(
  [x, y, w, h, r, turn = 0]: Shape,
  left: number,
  top: number,
  scale: number,
): Box {
  return {
    x: left + (x + w / 2) * scale,
    y: top + (y + h / 2) * scale,
    w: w * scale,
    h: h * scale,
    r: r * scale,
    turn,
  };
}

/** `box`, `by` times as large about its middle. */
function grown(box: Box, by: number): Box {
  return { ...box, w: box.w * by, h: box.h * by, r: box.r * by };
}

/** The place `dx`, `dy` from the middle of `box`, turned with it. */
function turned(box: Box, dx: number, dy: number): [number, number] {
  const angle = (box.turn * Math.PI) / 180;
  return [
    round(box.x + dx * Math.cos(angle) - dy * Math.sin(angle)),
    round(box.y + dx * Math.sin(angle) + dy * Math.cos(angle)),
  ];
}

/** A block's corner, never rounder than the block is wide (as a View's). */
function cornerOf(box: Box): number {
  return Math.min(box.r, box.w / 2, box.h / 2);
}

/** What a filled block is drawn with, before it is an op. */
export type BlockPiece =
  | { kind: "rect"; x: number; y: number; w: number; h: number; r: number }
  | { kind: "disc"; x: number; y: number; r: number }
  | { kind: "line"; points: number[]; width: number };

/**
 * A filled block as the page can draw it. As round as it is wide, it is a
 * dot, or one line as thick as it is from one round end to the other.
 * Upright, it is a square with round corners. Turned, it is the line round
 * the block shrunk by its corner, two corners thick, which draws its edge
 * and its round corners exactly; and that again, smaller, until the middle
 * is covered.
 */
export function blockPieces(box: Box): BlockPiece[] {
  const r = cornerOf(box);
  const short = Math.min(box.w, box.h);
  if (short - 2 * r < NEAR) {
    const half = (Math.max(box.w, box.h) - short) / 2;
    if (half < NEAR) {
      return [{ kind: "disc", x: round(box.x), y: round(box.y), r: round(short / 2) }];
    }
    const [dx, dy] = box.w >= box.h ? [half, 0] : [0, half];
    return [
      {
        kind: "line",
        points: [...turned(box, -dx, -dy), ...turned(box, dx, dy)],
        width: round(short),
      },
    ];
  }
  if (box.turn === 0) {
    return [
      {
        kind: "rect",
        x: round(box.x - box.w / 2),
        y: round(box.y - box.h / 2),
        w: round(box.w),
        h: round(box.h),
        r: round(r),
      },
    ];
  }
  // A line cannot draw a sharp corner: a turned block is at least this
  // round (none of the body's is sharper).
  const corner = Math.max(r, short * SHARPEST);
  const pieces: BlockPiece[] = [];
  let a = box.w / 2 - corner;
  let b = box.h / 2 - corner;
  for (;;) {
    pieces.push({
      kind: "line",
      points: [
        ...turned(box, -a, -b),
        ...turned(box, a, -b),
        ...turned(box, a, b),
        ...turned(box, -a, b),
        ...turned(box, -a, -b),
      ],
      width: round(2 * corner),
    });
    // A ring covers a corner's width on each side of its line: once the
    // line is that close to the middle, nothing is left bare.
    if (Math.min(a, b) <= corner) {
      return pieces;
    }
    a = Math.max(0, a - RING_STEP * corner);
    b = Math.max(0, b - RING_STEP * corner);
  }
}

/**
 * The line along the edge of `box`, `inset` pixels inside it, closed: the
 * middle of a border drawn inside the block, as a View's is.
 */
export function edgePoints(box: Box, inset: number): number[] {
  const r = Math.max(0, cornerOf(box) - inset);
  const a = Math.max(0, box.w / 2 - inset - r);
  const b = Math.max(0, box.h / 2 - inset - r);
  // Each corner's middle and the angle its quarter turn starts at, from the
  // top right one, clockwise.
  const corners: readonly (readonly [number, number, number])[] = [
    [a, -b, -90],
    [a, b, 0],
    [-a, b, 90],
    [-a, -b, 180],
  ];
  const points: number[] = [];
  for (const [cx, cy, from] of corners) {
    for (let i = 0; i <= ARC; i += 1) {
      const angle = ((from + (90 * i) / ARC) * Math.PI) / 180;
      points.push(...turned(box, cx + r * Math.cos(angle), cy + r * Math.sin(angle)));
    }
  }
  points.push(points[0], points[1]);
  return points;
}

/** The body, the head first: the blocks of the guide's body, which
 * `MuscleMap.tsx` keeps to itself. A test holds the two together. */
export const GYM_VIDEO_BODY: readonly Shape[] = [
  [13.5, 1.5, 13, 13, 6.5],
  [10, 17, 20, 34, 5],
  [2, 18, 6.5, 32, 3.25],
  [BODY_BOX.width - 2 - 6.5, 18, 6.5, 32, 3.25],
  [10, 52, 9.5, 24, 4.75],
  [BODY_BOX.width - 10 - 9.5, 52, 9.5, 24, 4.75],
  [11, 77, 8, 24, 4],
  [BODY_BOX.width - 11 - 8, 77, 8, 24, 4],
];

/** The lines of a scene, each written once however many pictures use it. */
function book(first: number[][]) {
  const paths = [...first];
  const known = new Map<string, number>(
    first.map((points, index) => [points.join(","), index]),
  );
  return {
    paths,
    of(points: number[]): number {
      const key = points.join(",");
      let at = known.get(key);
      if (at === undefined) {
        at = paths.length;
        paths.push(points);
        known.set(key, at);
      }
      return at;
    },
  };
}

/** The logo's heart `width` wide with its top left corner at `left`, `top`. */
function heartPath(left: number, top: number, width: number): number[] {
  const scale = width / HEART_BOX.width;
  return HEART_POINTS.flatMap(([x, y]) => [
    round(left + x * scale),
    round(top + y * scale),
  ]);
}

/** Where the card's things are in the video, in pixels. */
export type GymVideoSheet = {
  /** The side margin, and the width between the two. */
  left: number;
  wide: number;
  head: { top: number; height: number };
  title: { top: number; height: number };
  /** The bodies, or the dumbbell in their place: what is beside the
   * numbers, or over them without the exercises. */
  figure: { left: number; top: number; height: number };
  numbers: {
    left: number;
    top: number;
    /** A number's cell: a label over its value. */
    cell: { width: number; height: number };
    gap: number;
    columns: number;
    /** In the middle of their cells, on the card without exercises. */
    centred: boolean;
  };
  rows: { top: number; height: number; gap: number };
  more: { top: number; height: number };
  foot: { top: number; height: number };
};

/** Where the things of `card` are: the card's own places, a Story's. */
export function gymVideoSheet(card: GymShareCardModel): GymVideoSheet {
  const P = GYM_VIDEO_POINT;
  const width = VIDEO_WIDTH / P;
  const height = VIDEO_HEIGHT / P;
  const wide = width - 2 * PAD;
  const headHeight = Math.max(AVATAR, font.body.lineHeight + font.detail.lineHeight);
  const titleTop = PAD + headHeight + GAP;
  const blockTop = titleTop + font.title.lineHeight + GAP;
  const cellHeight = font.detail.lineHeight + font.heading.lineHeight;
  const footHeight = Math.max(space.lg, font.detail.lineHeight);
  const footTop = height - PAD - footHeight;
  const px = (value: number) => round(value * P);
  const shared = {
    left: px(PAD),
    wide: px(wide),
    head: { top: px(PAD), height: px(headHeight) },
    title: { top: px(titleTop), height: px(font.title.lineHeight) },
    foot: { top: px(footTop), height: px(footHeight) },
  };
  if (!card.exercises) {
    // The dumbbell over the numbers, in the middle of what is left between
    // the title and the site.
    const inner = DUMBBELL + space.xl + cellHeight;
    const top = blockTop + (footTop - GAP - blockTop - inner) / 2;
    const cell = wide / 2;
    const count = Math.max(1, card.numbers.length);
    return {
      ...shared,
      figure: { left: px((width - DUMBBELL) / 2), top: px(top), height: px(DUMBBELL) },
      numbers: {
        left: px((width - count * cell) / 2),
        top: px(top + DUMBBELL + space.xl),
        cell: { width: px(cell), height: px(cellHeight) },
        gap: 0,
        columns: count,
        centred: true,
      },
      rows: { top: px(footTop), height: px(ROW), gap: px(space.sm) },
      more: { top: px(footTop), height: px(font.detail.lineHeight) },
    };
  }
  const figureHeight = card.worked === null ? DUMBBELL : BODY;
  const figureWidth =
    card.worked === null
      ? DUMBBELL
      : (2 * BODY * BODY_BOX.width) / BODY_BOX.height + space.sm;
  const lines = Math.ceil(card.numbers.length / 2);
  const numbersHeight = lines * cellHeight + Math.max(0, lines - 1) * space.sm;
  const blockHeight = Math.max(figureHeight, numbersHeight);
  const numbersLeft = PAD + figureWidth + space.lg;
  const rowsTop = blockTop + blockHeight + GAP;
  const count = card.rows.length;
  const rowsHeight = count * ROW + Math.max(0, count - 1) * space.sm;
  return {
    ...shared,
    figure: {
      left: px(PAD),
      top: px(blockTop + (blockHeight - figureHeight) / 2),
      height: px(figureHeight),
    },
    numbers: {
      left: px(numbersLeft),
      top: px(blockTop + (blockHeight - numbersHeight) / 2),
      cell: { width: px((width - PAD - numbersLeft) / 2), height: px(cellHeight) },
      gap: px(space.sm),
      columns: 2,
      centred: false,
    },
    rows: { top: px(rowsTop), height: px(ROW), gap: px(space.sm) },
    more: {
      top: px(rowsTop + rowsHeight + (count > 0 ? space.sm : 0)),
      height: px(font.detail.lineHeight),
    },
  };
}

/** The video of `video`, picture by picture. */
export function gymVideoScene(video: GymVideo): VideoScene {
  const { card } = video;
  const P = GYM_VIDEO_POINT;
  const S = GYM_VIDEO_S;
  const w = VIDEO_WIDTH;
  const h = VIDEO_HEIGHT;
  const sheet = gymVideoSheet(card);
  const plan = gymVideoPlan(card);
  const kind = t(GYM.name);
  const right = sheet.left + sheet.wide;

  // The heart of the opening and of the ending, in the middle of the
  // picture with two lines of words under it.
  const heartWidth = w * BIG_HEART;
  const heartTall = heartHeight(heartWidth);
  const bigTop =
    (h -
      heartTall -
      (space.xl + font.display.lineHeight + space.sm + font.body.lineHeight) * P) /
    2;
  const bigWordsTop = bigTop + heartTall + space.xl * P;
  const bigSubTop = bigWordsTop + (font.display.lineHeight + space.sm) * P;
  const bigHeart = heartPath((w - heartWidth) / 2, bigTop, heartWidth);
  const bigLength = lengthOf(bigHeart);
  const lines = book([bigHeart]);

  // ── What the page draws ──────────────────────────────────────────────

  const line = (
    points: number[],
    width: number,
    role: GymVideoRole,
    alpha: number,
    upTo = WHOLE,
  ): VideoOp => ({
    k: "line",
    path: lines.of(points),
    upTo: upTo >= WHOLE ? WHOLE : round(upTo),
    width: round(width),
    color: paint(role),
    alpha: round3(alpha),
  });

  const disc = (
    x: number,
    y: number,
    r: number,
    role: GymVideoRole,
    alpha: number,
  ): VideoOp => ({
    k: "dot",
    x: round(x),
    y: round(y),
    r: round(r),
    fill: paint(role),
    ring: 0,
    ringColor: paint(role),
    alpha: round3(alpha),
  });

  const rect = (
    x: number,
    y: number,
    width: number,
    height: number,
    r: number,
    role: GymVideoRole,
    alpha: number,
  ): VideoOp => ({
    k: "rect",
    x: round(x),
    y: round(y),
    w: round(width),
    h: round(height),
    r: round(r),
    color: paint(role),
    alpha: round3(alpha),
  });

  /** A line as thick as `width` from one round end to the other. */
  const capsule = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    width: number,
    role: GymVideoRole,
    alpha: number,
  ): VideoOp =>
    Math.hypot(x1 - x0, y1 - y0) < NEAR
      ? disc(x0, y0, width / 2, role, alpha)
      : line([round(x0), round(y0), round(x1), round(y1)], width, role, alpha);

  const fill = (box: Box, role: GymVideoRole, alpha: number): VideoOp[] =>
    blockPieces(box).map((piece) => {
      if (piece.kind === "rect") {
        return rect(piece.x, piece.y, piece.w, piece.h, piece.r, role, alpha);
      }
      if (piece.kind === "disc") {
        return disc(piece.x, piece.y, piece.r, role, alpha);
      }
      return line(piece.points, piece.width, role, alpha);
    });

  /** A hollow block: its border, `border` thick, inside it; `drawn` of the
   * way round, from 0 to 1. */
  const edge = (
    box: Box,
    border: number,
    role: GymVideoRole,
    alpha: number,
    drawn = 1,
  ): VideoOp => {
    const points = edgePoints(box, border / 2);
    return line(
      points,
      border,
      role,
      alpha,
      drawn >= 1 ? WHOLE : lengthOf(points) * drawn,
    );
  };

  /** Words in a style of the tokens, from the top of their line. `x` is
   * their left edge, or their middle when centred; `size` in points, the
   * style's unless told; `by` grows the lot. One line unless told, the
   * last cut with «…». */
  const words = (
    text: string,
    type: Type,
    x: number,
    top: number,
    role: GymVideoRole,
    alpha: number,
    maxWidth: number,
    {
      align = "left",
      size = type.fontSize,
      by = 1,
      lines: most = 1,
    }: {
      align?: "left" | "center";
      size?: number;
      by?: number;
      lines?: number;
    } = {},
  ): VideoOp => {
    const letters = size * P * by;
    return {
      k: "text",
      text,
      x: round(x),
      y: round(top + (type.lineHeight * P * by - letters * LINE) / 2),
      size: round(letters),
      weight: Number(type.fontWeight),
      tracking: round(((type.letterSpacing ?? 0) * letters) / type.fontSize),
      color: paint(role),
      align,
      maxWidth: round(maxWidth),
      lines: most,
      alpha: round3(alpha),
    };
  };

  /** The app's badge, `size` wide: the heart on its yellow, its start dot. */
  const logo = (left: number, top: number, size: number, alpha: number): VideoOp[] => {
    const heart = size * LOGO.heart;
    const path = heartPath(
      left + (size - heart) / 2,
      top + (size - heartHeight(heart)) / 2,
      heart,
    );
    return [
      rect(left, top, size, size, size * LOGO.corner, "accent", alpha),
      line(path, size * LOGO.line, "onAccent", alpha),
      {
        k: "dot",
        x: path[0],
        y: path[1],
        r: round((size * LOGO.dot) / 2),
        fill: paint("dot"),
        ring: round(size * LOGO.ring),
        ringColor: paint("onAccent"),
        alpha: round3(alpha),
      },
    ];
  };

  /** The dumbbell in a square of `side`, `by` times as large about its
   * middle. */
  const dumbbell = (
    left: number,
    top: number,
    side: number,
    role: GymVideoRole,
    alpha: number,
    by = 1,
  ): VideoOp[] => {
    const at = (x: number, y: number): [number, number] => [
      left + side / 2 + (x - 0.5) * side * by,
      top + side / 2 + (y - 0.5) * side * by,
    ];
    const plates = [BELL.inner, BELL.outer].flatMap((plate) =>
      [plate.x, 1 - plate.x].map((x) =>
        capsule(
          ...at(x, 0.5 - plate.half),
          ...at(x, 0.5 + plate.half),
          plate.width * side * by,
          role,
          alpha,
        ),
      ),
    );
    return [
      capsule(
        ...at(BELL.bar.from, 0.5),
        ...at(BELL.bar.to, 0.5),
        BELL.bar.width * side * by,
        role,
        alpha,
      ),
      ...plates,
    ];
  };

  /** An exercise's figure at `frame` of its move, in a square of `side`. */
  const figure = (
    parts: readonly Part[],
    frame: number,
    left: number,
    top: number,
    side: number,
    alpha: number,
  ): VideoOp[] => {
    const scale = side / MOVE_BOX;
    return parts.flatMap((part) => {
      const role = SHADE_ROLE[part.shade];
      if (part.kind === "stroke") {
        const [ax, ay] = part.from[frame];
        const [bx, by] = part.to[frame];
        return [
          capsule(
            left + ax * scale,
            top + ay * scale,
            left + bx * scale,
            top + by * scale,
            part.width * scale,
            role,
            alpha,
          ),
        ];
      }
      const [x, y] = part.at[frame];
      if (part.kind === "disc") {
        return [
          disc(left + x * scale, top + y * scale, part.radius * scale, role, alpha),
        ];
      }
      // A rounded box, as round as it is narrow (`ExerciseFigure`).
      return fill(
        {
          x: left + x * scale,
          y: top + y * scale,
          w: part.width * scale,
          h: part.height * scale,
          r: (Math.min(part.width, part.height) * scale) / 2,
          turn: part.angle,
        },
        role,
        alpha,
      );
    });
  };

  // ── What does not change from one picture to the next ────────────────

  // The bodies: each block's edge, and the muscles in the order they light.
  const bodyScale = sheet.figure.height / BODY_BOX.height;
  const bodyWidth = BODY_BOX.width * bodyScale;
  const bodyLeft: Readonly<Record<BodySide, number>> = {
    front: sheet.left,
    back: sheet.left + bodyWidth + space.sm * P,
  };
  // The borders of the card's body, a View's: never thinner than a point.
  const bodyBorder = Math.max(P, bodyScale * 0.7);
  const alsoBorder = Math.max(1.5 * P, bodyScale * 1.4);
  const sides: readonly BodySide[] = ["front", "back"];
  const lit =
    card.exercises && card.worked !== null
      ? litMuscles(card.worked).map((one, index) => ({
          ...one,
          at: plan.muscles[index],
          boxes: MUSCLE_ZONES[one.muscle].map((shape) =>
            boxOf(shape, bodyLeft[one.side], sheet.figure.top, bodyScale),
          ),
        }))
      : [];

  // A body and a muscle are many lines, and from one picture to the next
  // most stay as they were: each is made once for each state it is in, and
  // the pictures share it.
  const made = new Map<string, VideoOp[]>();
  const once = (key: string, make: () => VideoOp[]): VideoOp[] => {
    let ops = made.get(key);
    if (ops === undefined) {
      ops = make();
      made.set(key, ops);
    }
    return ops;
  };
  /** Things at `alpha` of their own. */
  const faded = (ops: VideoOp[], alpha: number): VideoOp[] =>
    alpha >= 1 ? ops : ops.map((op) => ({ ...op, alpha: round3(op.alpha * alpha) }));

  /** A body `drawn` of the way, from 0 to 1: each block's edge, and the
   * back of the head filled: hair, so the two sides differ. */
  const body = (side: BodySide, drawn: number): VideoOp[] =>
    GYM_VIDEO_BODY.flatMap((shape, block) => {
      const box = boxOf(shape, bodyLeft[side], sheet.figure.top, bodyScale);
      return [
        ...(block === 0 && side === "back" ? fill(box, "strong", drawn) : []),
        edge(box, bodyBorder, "strong", drawn, drawn),
      ];
    });

  /** A muscle `by` times its size: filled, as a main one, or outlined. */
  const muscle = (one: (typeof lit)[number], by: number): VideoOp[] =>
    one.boxes.flatMap((box) =>
      one.main
        ? fill(grown(box, by), "muscle", 1)
        : [edge(grown(box, by), alsoBorder * by, "muscle", 1)],
    );

  // The exercises: each with its figure's parts and how long its move takes.
  const rows = card.rows.map((row: GymShareRow, index) => {
    const move = row.exercise === undefined ? null : moveOf(row.exercise);
    return {
      row,
      at: plan.rows[index],
      parts: move === null ? null : partsOf(move),
      seconds: move?.seconds ?? 2.4,
      top: sheet.rows.top + index * (sheet.rows.height + sheet.rows.gap),
    };
  });

  // The numbers: all as large as the widest of them allows in its cell.
  const valueSize = Math.min(
    ...card.numbers.map((number) =>
      fitted(number.value, font.heading.fontSize, sheet.numbers.cell.width / P),
    ),
    font.heading.fontSize,
  );

  const title = video.title ?? kind;
  // The opening's title: as large as a result's number; a long one smaller,
  // down to a page's title, and then on two lines, the words under it a
  // line lower.
  const openingSize = Math.max(
    font.title.fontSize,
    fitted(title, font.display.fontSize, sheet.wide / P),
  );
  const openingLines = emsOf(title) * openingSize * P > sheet.wide ? 2 : 1;
  const openingSubTop =
    openingLines === 1 ? bigSubTop : bigSubTop + openingSize * LINE * P;
  const day =
    video.title === null
      ? video.day
      : [kind, video.day].filter((one) => one !== "").join(" · ");
  const sub = [
    video.name,
    video.title === null ? "" : kind,
    card.numbers[0]?.value ?? "",
  ]
    .filter((one) => one !== "")
    .join(" · ");
  const more = moreLabel(card.more);
  const brandName = emsOf("MuW") * font.cardTitle.fontSize * P;
  const brandLeft = right - brandName - (space.xl + space.xs) * P;

  // ── One picture ──────────────────────────────────────────────────────

  const frameAt = (i: number): VideoOp[] => {
    const time = i / VIDEO_FPS;
    // The halo at the top, under everything, from the first picture to the
    // last: the yellow over the ground, as on the card.
    const ops: VideoOp[] = [
      disc(w * HALO.x, h * HALO.y, w * HALO.r, "accent", HERO_HALO_SHARE),
    ];
    const rise = (k: number) => (1 - k) * RISE * P;

    // 1. The opening: the heart is drawn, the title and who it is come up.
    const opening = 1 - span(time, ...S.openingGoes);
    if (opening > 0) {
      const drawn = span(time, ...S.heart);
      if (drawn > 0) {
        ops.push({
          k: "line",
          path: HEART_PATH,
          upTo: round(bigLength * drawn),
          width: round(heartWidth * BIG_HEART_LINE),
          color: paint("accent"),
          alpha: round3(opening),
        });
      }
      const titled = span(time, ...S.title);
      if (titled > 0) {
        ops.push(
          words(
            title,
            font.display,
            w / 2,
            bigWordsTop + rise(titled),
            "ink",
            opening * titled,
            sheet.wide,
            { align: "center", size: openingSize, lines: openingLines },
          ),
        );
      }
      const said = span(time, ...S.sub);
      if (said > 0) {
        ops.push(
          words(
            sub,
            font.body,
            w / 2,
            openingSubTop + rise(said),
            "muted",
            opening * said,
            sheet.wide,
            { align: "center" },
          ),
        );
      }
    }

    // 2. The card builds itself.
    const there = span(time, ...S.card) * (1 - span(time, ...S.cardGoes));
    if (there > 0) {
      const head = span(time, ...S.head);
      if (head > 0) {
        const top = sheet.head.top + rise(head);
        const alpha = there * head;
        const middle = top + sheet.head.height / 2;
        const who = sheet.left + (AVATAR + space.sm) * P;
        const lineTop =
          middle - ((font.body.lineHeight + font.detail.lineHeight) * P) / 2;
        ops.push(
          disc(
            sheet.left + (AVATAR * P) / 2,
            middle,
            (AVATAR * P) / 2,
            "accent",
            alpha,
          ),
          words(
            video.name.charAt(0).toUpperCase(),
            font.cardTitle,
            sheet.left + (AVATAR * P) / 2,
            middle - (font.cardTitle.lineHeight * P) / 2,
            "onAccent",
            alpha,
            AVATAR * P,
            { align: "center" },
          ),
          words(
            video.name,
            font.body,
            who,
            lineTop,
            "ink",
            alpha,
            brandLeft - space.sm * P - who,
          ),
          words(
            day,
            font.detail,
            who,
            lineTop + font.body.lineHeight * P,
            "muted",
            alpha,
            brandLeft - space.sm * P - who,
          ),
          ...logo(brandLeft, middle - (space.xl * P) / 2, space.xl * P, alpha),
          words(
            "MuW",
            font.cardTitle,
            right - brandName,
            middle - (font.cardTitle.lineHeight * P) / 2,
            "ink",
            alpha,
            brandName + space.sm * P,
          ),
        );
      }
      const titled = span(time, ...S.cardTitle);
      if (titled > 0) {
        ops.push(
          words(
            title,
            font.title,
            sheet.left,
            sheet.title.top + rise(titled),
            "ink",
            there * titled,
            sheet.wide,
          ),
        );
      }

      if (card.exercises && card.worked !== null) {
        // The bodies draw themselves, the front first.
        sides.forEach((side, index) => {
          const from = S.bodies + index * S.bodyStep;
          const drawn = span(time, from, from + S.bodyTakes);
          if (drawn > 0) {
            ops.push(
              ...faded(
                drawn < 1 ? body(side, drawn) : once(side, () => body(side, 1)),
                there,
              ),
            );
          }
        });
        // The muscles light one at a time: those that help under the main
        // ones, as the card lays them.
        for (const main of [false, true]) {
          lit.forEach((one, index) => {
            const k = span(time, one.at, one.at + S.muscleTakes);
            if (one.main !== main || k <= 0) {
              return;
            }
            const by =
              Math.round(
                (POP_FROM + (1 - POP_FROM) * k + POP_OVER * Math.sin(Math.PI * k)) *
                  100,
              ) / 100;
            ops.push(
              ...faded(
                once(`${index} ${by}`, () => muscle(one, by)),
                there * k,
              ),
            );
          });
        }
      } else {
        // No body to show: the dumbbell in its place.
        const k = span(time, S.bodies, S.bodies + S.bodyTakes);
        if (k > 0) {
          const by = POP_FROM + (1 - POP_FROM) * k + POP_OVER * Math.sin(Math.PI * k);
          ops.push(
            ...dumbbell(
              sheet.figure.left,
              sheet.figure.top,
              sheet.figure.height,
              "accent",
              there * k,
              by,
            ),
          );
        }
      }

      // The numbers come, then climb to the card's own.
      const share = span(time, ...plan.count);
      card.numbers.forEach((number, index) => {
        const k = span(time, plan.numbers[index], plan.numbers[index] + S.numberTakes);
        if (k <= 0) {
          return;
        }
        const column = index % sheet.numbers.columns;
        const left = sheet.numbers.left + column * sheet.numbers.cell.width;
        const top =
          sheet.numbers.top +
          Math.floor(index / sheet.numbers.columns) *
            (sheet.numbers.cell.height + sheet.numbers.gap) +
          rise(k);
        const place = sheet.numbers.centred
          ? ({ x: left + sheet.numbers.cell.width / 2, align: "center" } as const)
          : ({ x: left, align: "left" } as const);
        ops.push(
          words(
            number.label,
            font.detail,
            place.x,
            top,
            "muted",
            there * k,
            sheet.numbers.cell.width - space.xs * P,
            { align: place.align },
          ),
          words(
            climbing(number, share, video.durationS),
            font.heading,
            place.x,
            top + font.detail.lineHeight * P,
            number.key,
            there * k,
            sheet.numbers.cell.width,
            { align: place.align, size: valueSize },
          ),
        );
      });

      // The exercises come in from the side, each figure doing its move.
      for (const one of rows) {
        const k = span(time, one.at, one.at + S.rowTakes);
        if (k <= 0) {
          continue;
        }
        const alpha = there * k;
        const left = sheet.left + (1 - k) * SLIDE * P;
        const middle = one.top + sheet.rows.height / 2;
        const box = left + ROW_PAD * P;
        const pill = (emsOf(one.row.best) * font.detail.fontSize + 2 * space.sm) * P;
        const pillLeft = left + sheet.wide - space.md * P - pill;
        const pillTall = (font.detail.lineHeight + 2 * SET_PAD) * P;
        const count =
          one.row.count === null ? 0 : emsOf(one.row.count) * font.detail.fontSize * P;
        const countLeft =
          pillLeft - (one.row.count === null ? 0 : space.sm * P + count);
        const name = box + (FIGURE_BOX + space.sm) * P;
        ops.push(
          rect(
            left,
            one.top,
            sheet.wide,
            sheet.rows.height,
            radius.md * P,
            "surface",
            alpha,
          ),
          rect(
            box,
            one.top + ROW_PAD * P,
            FIGURE_BOX * P,
            FIGURE_BOX * P,
            radius.sm * P,
            "raised",
            alpha,
          ),
        );
        const inset = ((FIGURE_BOX - FIGURE) / 2) * P;
        if (one.parts === null) {
          // An exercise the runner named has no figure: the dumbbell.
          const small = (FIGURE - space.sm) * P;
          ops.push(
            ...dumbbell(
              box + (FIGURE_BOX * P - small) / 2,
              middle - small / 2,
              small,
              "muted",
              alpha,
            ),
          );
        } else {
          const turn = (Math.max(0, time - one.at) / one.seconds) % 1;
          ops.push(
            ...figure(
              one.parts,
              Math.round(turn * FRAMES),
              box + inset,
              one.top + ROW_PAD * P + inset,
              FIGURE * P,
              alpha,
            ),
          );
        }
        ops.push(
          words(
            one.row.name,
            font.small,
            name,
            middle - (font.small.lineHeight * P) / 2,
            "ink",
            alpha,
            countLeft - space.sm * P - name,
          ),
        );
        if (one.row.count !== null) {
          ops.push(
            words(
              one.row.count,
              font.detail,
              countLeft + count / 2,
              middle - (font.detail.lineHeight * P) / 2,
              "muted",
              alpha,
              count + space.sm * P,
              { align: "center" },
            ),
          );
        }
        ops.push(
          rect(
            pillLeft,
            middle - pillTall / 2,
            pill,
            pillTall,
            pillTall / 2,
            one.row.marked ? "accent" : "raised",
            alpha,
          ),
          words(
            one.row.best,
            font.detail,
            pillLeft + pill / 2,
            middle - (font.detail.lineHeight * P) / 2,
            one.row.marked ? "onAccent" : "muted",
            alpha,
            pill - space.sm * P,
            { align: "center" },
          ),
        );
      }
      if (more !== null) {
        const k = span(time, plan.more, plan.more + S.lastTakes);
        if (k > 0) {
          ops.push(
            words(
              more,
              font.detail,
              sheet.left + space.xs * P,
              sheet.more.top + rise(k),
              "muted",
              there * k,
              sheet.wide,
            ),
          );
        }
      }
      const foot = span(time, plan.foot, plan.foot + S.lastTakes);
      if (foot > 0) {
        const top = sheet.foot.top + rise(foot);
        const size = space.lg * P;
        ops.push(
          ...logo(sheet.left, top + (sheet.foot.height - size) / 2, size, there * foot),
          words(
            "getmuw.app",
            font.detail,
            sheet.left + size + (space.xs + 2) * P,
            top + (sheet.foot.height - font.detail.lineHeight * P) / 2,
            "muted",
            there * foot,
            sheet.wide,
          ),
        );
      }
    }

    // 3. The ending: the heart whole, «MuW» and the site, growing a little
    // as they come, then still to the last picture.
    const ending = span(time, ...S.ending);
    if (ending > 0) {
      const by =
        Math.round(
          (ENDING_FROM + (1 - ENDING_FROM) * span(time, S.ending[0], S.endingGrown)) *
            200,
        ) / 200;
      const about = (y: number) => h / 2 + (y - h / 2) * by;
      const heart =
        by === 1
          ? bigHeart
          : bigHeart.map((value, index) =>
              round(index % 2 === 0 ? w / 2 + (value - w / 2) * by : about(value)),
            );
      ops.push(
        line(heart, heartWidth * BIG_HEART_LINE * by, "accent", ending),
        words(
          "MuW",
          font.display,
          w / 2,
          about(bigWordsTop),
          "ink",
          ending,
          sheet.wide,
          {
            align: "center",
            by,
          },
        ),
        words(
          "getmuw.app",
          font.body,
          w / 2,
          about(bigSubTop),
          "muted",
          ending,
          sheet.wide,
          { align: "center", by },
        ),
      );
    }
    // Nothing the eye cannot see: a thing not there yet, words with nothing
    // in them (a day nobody knows).
    return ops.filter((op) => op.alpha > 0 && (op.k !== "text" || op.text !== ""));
  };

  const frames = Array.from({ length: VIDEO_SECONDS * VIDEO_FPS }, (_, i) =>
    frameAt(i),
  );
  return {
    width: w,
    height: h,
    fps: VIDEO_FPS,
    // The night's ground with no map under it, as «2D».
    look: "2d",
    colors: GYM_VIDEO_COLORS,
    map: null,
    paths: lines.paths,
    character: null,
    frames,
  };
}
