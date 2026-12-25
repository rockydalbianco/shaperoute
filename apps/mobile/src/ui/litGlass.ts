import type { ViewStyle } from "react-native";

import { color, glass, radius } from "../theme/tokens";
import type { ButtonKind } from "./buttonGlass";
import { glassRaise } from "./glassRaise";
import type { GlassMode } from "./useGlassMode";

type Shadows = Exclude<ViewStyle["boxShadow"], string | undefined>;

/**
 * The glass of the buttons while an activity is recorded (TASK-690, the
 * mock-up the user approved on 2026-12-23): lit from above. `buttonGlass`
 * lays the page's own tint, which on the page itself is only an outline;
 * here the ground is `surfaceRaised`, as for every control, with the light
 * falling in from the top edge and the short shadow under it. The words
 * keep the contrast they have on `surfaceRaised`.
 *
 * `primary` keeps its yellow and takes the same light. With «Reduce
 * Transparency» or «Increase Contrast» nothing is added: the button's own
 * flat ground stays.
 */
export function litGlass(mode: GlassMode, kind: ButtonKind): ViewStyle {
  if (mode !== "glass") {
    return {};
  }
  const raised = glassRaise(mode).boxShadow as Shadows;
  const lit: ViewStyle = {
    boxShadow: [
      ...(Array.isArray(raised) ? raised : []),
      { inset: true, offsetX: 0, offsetY: 10, blurRadius: 14, color: glass.rimTop },
    ],
  };
  if (kind === "primary") {
    return lit;
  }
  return {
    ...lit,
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderColor: color.borderStrong,
    ...(kind === "round" ? { borderRadius: radius.pill } : {}),
  };
}
