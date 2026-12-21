import {
  darkerSystemColors,
  highTextContrast,
  reduceTransparency,
  useSystemSetting,
} from "./systemPrefs";

/**
 * How the glass is drawn (TASK-469, ADR-0383):
 * - `glass`: see-through, with its rim of light and its shadow;
 * - `solid`: opaque, for «Reduce Transparency» on iOS;
 * - `contrast`: opaque with a strong edge, for «Increase Contrast» on iOS
 *   and «High contrast text» on Android.
 */
export type GlassMode = "glass" | "solid" | "contrast";

/** The mode the phone's settings ask for: contrast wins over transparency. */
export function glassModeOf(
  reduceTransparency: boolean,
  increaseContrast: boolean,
): GlassMode {
  if (increaseContrast) {
    return "contrast";
  }
  return reduceTransparency ? "solid" : "glass";
}

/**
 * The glass mode the phone asks for, followed after, like
 * `useReduceMotion`. Until the phone has answered, the glass is
 * see-through, as the settings are for most. Each question answers
 * `false` on the platform that does not have it. The three settings are
 * asked once for the whole app (`systemPrefs.ts`, TASK-535 part F).
 */
export function useGlassMode(): GlassMode {
  const clear = useSystemSetting(reduceTransparency);
  const darker = useSystemSetting(darkerSystemColors);
  const highText = useSystemSetting(highTextContrast);
  return glassModeOf(clear, darker || highText);
}
