import type { ViewStyle } from "react-native";

import { segmentTrackFace } from "../screens/Segmented";
import { color, radius } from "../theme/tokens";
import { glassRaise } from "./glassRaise";
import type { GlassMode } from "./useGlassMode";

/**
 * The faces of a button in the glass look (TASK-561, ADR-0441, direction B):
 * laid over the button's own style, they add the glass and change nothing
 * else — size, padding and the place to touch stay.
 *
 * - `plain`: a grey pill, a rounded box, an outline — the glass laid with
 *   its rim and light (`segmentTrackFace`), raised out of the page
 *   (`glassRaise`), and the 1 pt `borderStrong` edge every control keeps to
 *   be found in sunlight (TASK-086). The button keeps its own corners;
 * - `round`: the same, as a circle, the header's round buttons;
 * - `primary`: the yellow command keeps its yellow (never a tint of the
 *   glass) and takes only the light on top and the short shadow.
 *
 * With «Reduce Transparency» or «Increase Contrast» nothing is added: the
 * button stays as flat as before. The round buttons that float over a map
 * or a photo draw the phone's real glass instead, where it can be
 * (`CloseButton.tsx`).
 */
export type ButtonKind = "plain" | "round" | "primary";

type Shadows = Exclude<ViewStyle["boxShadow"], string | undefined>;

/** The shadows of a face, as a list: none when it has none. */
function shadowsOf(face: ViewStyle): Shadows {
  return Array.isArray(face.boxShadow) ? (face.boxShadow as Shadows) : [];
}

export function buttonGlass(mode: GlassMode, kind: ButtonKind): ViewStyle {
  if (mode !== "glass") {
    return {};
  }
  const raised = glassRaise(mode);
  if (kind === "primary") {
    return raised;
  }
  const laid = segmentTrackFace(mode);
  const face: ViewStyle = {
    ...laid,
    borderWidth: 1,
    borderColor: color.borderStrong,
    boxShadow: [...shadowsOf(laid), ...shadowsOf(raised)],
  };
  return kind === "round" ? { ...face, borderRadius: radius.pill } : face;
}
