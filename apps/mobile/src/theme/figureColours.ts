import { paletteOf, tone } from "./tokens";
import type { ToneChoice } from "./tone";

/**
 * The colours of the moving figure (TASK-676 part P, ADR-0492): a person with
 * skin, hair and clothes in flat tints, as on the sketch the user chose on
 * 2026-12-23. They live here, beside the tokens, because they belong to the
 * drawing alone: nothing else of the app is skin or cloth.
 *
 * The far arm and leg are a shade of their own, so the two sides read apart
 * without transparency. The yellow is the token's, on the part that works,
 * always inside a dark edge: on the light clothes of the dark tone the
 * yellow alone would not read. One skin tone for now.
 */
export type FigureColours = {
  readonly skin: string;
  readonly skinFar: string;
  /** Between the two, so the neck reads apart from the head. */
  readonly neck: string;
  readonly hair: string;
  readonly top: string;
  readonly leg: string;
  readonly legFar: string;
  readonly mat: string;
  readonly metal: string;
  /** The reformer's rail. */
  readonly rail: string;
  /** The wheels and the grip of the bar. */
  readonly grip: string;
  /** What the hands or the feet hold: ring, ball, band, straps. */
  readonly tool: string;
  /** The part that works, and the edge round it. */
  readonly work: string;
  readonly workEdge: string;
  /** The dots where the hand or the foot passes. */
  readonly trail: string;
};

const BODY = {
  light: {
    skin: "#C99B7C",
    skinFar: "#A87F64",
    neck: "#BA8E71",
    hair: "#17181A",
    top: "#2B2F36",
    leg: "#3A4049",
    legFar: "#6D747E",
    mat: "#B9C4CC",
    metal: "#8A9199",
    rail: "#CFD4D8",
    tool: "#3F8482",
  },
  dark: {
    skin: "#D6AA8B",
    skinFar: "#94715A",
    neck: "#B89075",
    hair: "#5A4538",
    top: "#E4E6E9",
    leg: "#C3C8CF",
    legFar: "#7B828C",
    mat: "#3F4A53",
    metal: "#8F969E",
    rail: "#454B52",
    tool: "#6FB3B0",
  },
} as const;

/** The figure's colours in `choice`'s tone; the same at every step of it. */
export function figureColoursOf(choice: ToneChoice): FigureColours {
  const palette = paletteOf(choice);
  return {
    ...BODY[choice.tone],
    grip: palette.text,
    work: palette.accent,
    workEdge: palette.onAccent,
    trail: palette.textMuted,
  };
}

export const figureColour: FigureColours = figureColoursOf(tone);
