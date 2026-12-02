import {
  contrastOf,
  type ShareColour,
  shareColour,
  shareDay,
  shareInk,
  shareNight,
} from "../theme/tokens";

/**
 * How the post's picture is drawn (TASK-529, ADR-0425, the user's choices of
 * 2026-12-02): its ground, the colour and thickness of its line, and
 * whether the title is on it. «Night» and «Day» are the video's grounds;
 * the others are the eight colours of `shareColour`, white left out of the
 * grounds because «Day» is white. Not kept with the post, as the look was
 * not (TASK-450): the post opens yellow with a black line.
 */
export type PostGround = "night" | "day" | Exclude<ShareColour, "white">;

/** The line's colour: one of the eight, or black. */
export type PostLineColour = ShareColour | "black";

export type PostThickness = "thin" | "medium" | "thick";

export type PostStyle = {
  ground: PostGround;
  line: PostLineColour;
  thickness: PostThickness;
  /** Whether the run's title and day are written over the drawing. */
  title: boolean;
};

/** In the order the «Background» row offers them. */
export const POST_GROUNDS: readonly PostGround[] = [
  "night",
  "day",
  "yellow",
  "orange",
  "pink",
  "purple",
  "blue",
  "lightBlue",
  "green",
];

/** In the order the «Line» row offers them. */
export const POST_LINE_COLOURS: readonly PostLineColour[] = [
  "yellow",
  "orange",
  "pink",
  "purple",
  "blue",
  "lightBlue",
  "green",
  "white",
  "black",
];

export const POST_THICKNESSES: readonly PostThickness[] = ["thin", "medium", "thick"];

/** The post as it opens: the logo's yellow, the drawing in black (ADR-0129). */
export const FIRST_STYLE: PostStyle = {
  ground: "yellow",
  line: "black",
  thickness: "medium",
  title: true,
};

/** The least contrast of words on the ground (WCAG 2, AA). */
export const POST_INK_CONTRAST = 4.5;

/** The least contrast of the line on the ground: a shape, not words. */
export const POST_LINE_CONTRAST = 3;

/** How thick the line is, as a share of the post's width. «Medium» is the
 * line the post always had. */
const THICKNESS_SHARE: Record<PostThickness, number> = {
  thin: 0.012,
  medium: 0.02,
  thick: 0.032,
};

export function thicknessShare(thickness: PostThickness): number {
  return THICKNESS_SHARE[thickness];
}

/** The ground's colour. */
export function groundHex(ground: PostGround): string {
  switch (ground) {
    case "night":
      return shareNight.ground;
    case "day":
      return shareDay.ground;
    default:
      return shareColour[ground].vivid;
  }
}

/** The words' colour on `ground`: the video's on «Night» and «Day», the
 * logo's black on its yellow, and on another colour the black or the white
 * that reads more. */
export function inkOf(ground: PostGround): string {
  switch (ground) {
    case "night":
      return shareNight.ink;
    case "day":
      return shareDay.ink;
    case "yellow":
      return shareInk.dark;
    default: {
      const hex = groundHex(ground);
      return contrastOf(shareInk.dark, hex) >= contrastOf(shareInk.light, hex)
        ? shareInk.dark
        : shareInk.light;
    }
  }
}

/** Whether `ground` is light: its words are dark. */
function isLight(ground: PostGround): boolean {
  return inkOf(ground) !== shareInk.light && ground !== "night";
}

/** The line's colour on `ground`: the colour's vivid shade on a dark ground,
 * its deep one on a light ground. */
export function lineHex(line: PostLineColour, ground: PostGround): string {
  if (line === "black") {
    return shareInk.dark;
  }
  const shades = shareColour[line];
  return isLight(ground) ? shades.deep : shades.vivid;
}

/** Whether `line` can be chosen on `ground`: not the ground's own colour,
 * and seen at `POST_LINE_CONTRAST`. */
export function lineReads(line: PostLineColour, ground: PostGround): boolean {
  return (
    line !== ground &&
    contrastOf(lineHex(line, ground), groundHex(ground)) >= POST_LINE_CONTRAST
  );
}

/** The line colours `ground` offers, in the row's order. */
export function linesOn(ground: PostGround): PostLineColour[] {
  return POST_LINE_COLOURS.filter((line) => lineReads(line, ground));
}

/** `style` on another ground: the line stays when it still reads there, or
 * becomes the black or the white that does. */
export function withGround(style: PostStyle, ground: PostGround): PostStyle {
  if (lineReads(style.line, ground)) {
    return { ...style, ground };
  }
  const line: PostLineColour = lineReads("black", ground) ? "black" : "white";
  return { ...style, ground, line };
}

/** What `style` paints the picture with. */
export type StyleColours = {
  ground: string;
  ink: string;
  line: string;
};

export function styleColours(style: PostStyle): StyleColours {
  return {
    ground: groundHex(style.ground),
    ink: inkOf(style.ground),
    line: lineHex(style.line, style.ground),
  };
}
