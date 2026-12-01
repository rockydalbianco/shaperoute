import { createContext, useContext } from "react";
import { StyleSheet, type ViewStyle } from "react-native";

import { segmentTrackFace } from "../screens/Segmented";
import { color, glass, type GlassColors, type Palette, radius } from "../theme/tokens";
import { type GlassMode, useGlassMode } from "../ui/useGlassMode";

/**
 * A group of rows of «Settings» in `mode` (TASK-469 A6, ADR-0383,
 * «Capsula»): the corners at 24 and the edges of the laid glass of the
 * segments — the thin rim all round and the light on top. The face stays
 * `surface`, so the words of the rows keep the contrast they had. With
 * «Reduce Transparency» it is as before, `surface` edged in `border`; with
 * «Increase Contrast» the edge is `borderStrong`.
 *
 * It goes over the group's own style, which keeps its layout.
 */
export function settingsGroupFace(
  mode: GlassMode,
  colors: GlassColors = glass,
  palette: Palette = color,
): ViewStyle {
  return {
    ...segmentTrackFace(mode, colors, palette),
    backgroundColor: palette.surface,
    borderWidth: 0,
    borderRadius: radius.group,
  };
}

/**
 * A row inside a group drawn as one card (TASK-523 C1, ADR-0417; the
 * user's «Sì, gruppi come iPhone», 2026-11-29): no face of its own, the
 * card's glass shows through, a hairline on top parts it from the row
 * above. The card hides the first row's line under its edge.
 */
export function settingsRowFace(palette: Palette = color): ViewStyle {
  return {
    backgroundColor: "transparent",
    boxShadow: [],
    borderWidth: 0,
    borderRadius: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.hairline,
  };
}

/**
 * Whether the rows below are inside a group drawn as one card: then each
 * row is `settingsRowFace`, else, as before, a group of its own.
 */
export const InSettingsGroup = createContext(false);

/** The face of a group of rows of «Settings», as the phone asks for it. */
export function useSettingsGroup(): ViewStyle {
  const mode = useGlassMode();
  return useContext(InSettingsGroup) ? settingsRowFace() : settingsGroupFace(mode);
}
