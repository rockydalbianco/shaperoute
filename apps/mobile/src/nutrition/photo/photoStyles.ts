import { StyleSheet } from "react-native";

import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  type Palette,
  radius,
  space,
} from "../../theme/tokens";
import { inkOn, tintOver } from "../../ui/tint";

/**
 * The colours of «Add from a photo» (TASK-489 part M; the user's ask of
 * 2026-12-03, «più aesthetic e colorate anche i tasti»). The feature wears
 * the green of what was eaten (`food`), as the diary's ring does: its
 * buttons, its chips and the panel of a reading are that green's veil over
 * a card, with the green as their edge. A reading that went wrong wears the
 * warning's veil, and what removes a food the error's. The yellow stays the
 * one main action of each step. Words on a veil are in its colour only
 * where that reads as words (`inkOn`), else in the text's.
 */
export type PhotoLook = {
  /** The feature's colour: an edge, a sign, a spinner. */
  readonly colour: string;
  /** Its veil over a card: the face of a soft button, a chip, a panel. */
  readonly veil: string;
  /** Words on the veil. */
  readonly ink: string;
  /** A reading that went wrong: its panel and the words on it. */
  readonly warnVeil: string;
  /** What takes a food away: its edge, its face, its words. */
  readonly danger: string;
  readonly dangerVeil: string;
  readonly dangerInk: string;
};

type Grounds = Pick<
  Palette,
  "background" | "surface" | "section" | "text" | "food" | "warning" | "error"
>;

/** The look in a tone: every colour is a token, or a token's veil. */
export function photoLookOf(palette: Grounds = color): PhotoLook {
  return {
    colour: palette.food,
    veil: tintOver(palette.food, palette.surface),
    ink: inkOn(palette.food, palette.text, palette),
    warnVeil: tintOver(palette.warning, palette.surface),
    danger: palette.error,
    dangerVeil: tintOver(palette.error, palette.surface),
    dangerInk: inkOn(palette.error, palette.text, palette),
  };
}

export const photoLook: PhotoLook = photoLookOf();

/** The side of the sign at the head of a step, in points. */
export const PHOTO_SIGN = 48;

export const photoStyles = StyleSheet.create({
  /** A button that is not the step's main one: the green's veil and edge. */
  soft: {
    borderColor: photoLook.colour,
    backgroundColor: photoLook.veil,
  },
  softText: {
    color: photoLook.ink,
  },
  /** A button that takes something away. */
  danger: {
    borderColor: photoLook.danger,
    backgroundColor: photoLook.dangerVeil,
  },
  dangerText: {
    color: photoLook.dangerInk,
  },
  /** A small button in a row of them: «Add from a photo», «Add a food». */
  chip: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: photoLook.colour,
    backgroundColor: photoLook.veil,
  },
  chipText: {
    color: photoLook.ink,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  /** The picture beside a chip's or a step's words: never read aloud. */
  sign: {
    fontSize: fontSize.body,
  },
  signLarge: {
    fontSize: PHOTO_SIGN / 2,
  },
  /** What a reading says in its meal, and the notes of a step. */
  panel: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: photoLook.veil,
  },
  panelWarn: {
    backgroundColor: photoLook.warnVeil,
  },
  /** A number that is the feature's: calories of the list. */
  number: {
    ...font.body,
    color: photoLook.ink,
    fontWeight: fontWeight.semibold,
  },
});
