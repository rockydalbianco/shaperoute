import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * The phone's accessibility settings the app's look follows (TASK-535
 * part F): «Reduce Motion», «Reduce Transparency», «Increase Contrast» on
 * iOS and «High contrast text» on Android. Each is asked once and followed
 * with one listener, shared by every component that reads it, instead of
 * a question and a listener for each of them (the 439 `Tap`s and 42 glass
 * surfaces of the app each asked on their own, and a `Tap` already on
 * screen was rebuilt when the answer came).
 *
 * Asked when the first component reads it, and kept while any does (the
 * app always has some on screen). When the last one goes, the setting is
 * forgotten and asked again by the next: a test that changes the phone's
 * answer between two renders sees the new one.
 *
 * Until the phone has answered, a setting is off, as it is for most; a
 * phone that cannot say leaves it off.
 */
export type SystemSetting = {
  /** The value now: `false` until the phone has answered. */
  get: () => boolean;
  /** For `useSyncExternalStore`: called again whenever the value changes. */
  subscribe: (onChange: () => void) => () => void;
};

/** The change events of the settings read here. */
type SettingEvent =
  | "reduceMotionChanged"
  | "reduceTransparencyChanged"
  | "darkerSystemColorsChanged"
  | "highTextContrastChanged";

/** One setting: its question to the phone and the event it changes with. */
export function systemSetting(
  question: () => Promise<boolean>,
  event: SettingEvent,
): SystemSetting {
  let value = false;
  // A new round each time the setting is asked again: a late answer to an
  // old round is not taken.
  let round = 0;
  let listening: { remove: () => void } | null = null;
  const readers = new Set<() => void>();

  const set = (on: boolean) => {
    if (on === value) {
      return;
    }
    value = on;
    for (const reader of [...readers]) {
      reader();
    }
  };

  const start = () => {
    round += 1;
    const asked = round;
    question().then(
      (on) => {
        if (asked === round && readers.size > 0) {
          set(on);
        }
      },
      () => {},
    );
    listening = AccessibilityInfo.addEventListener(event, (on: boolean) => {
      if (asked === round) {
        set(on);
      }
    });
  };

  const stop = () => {
    round += 1;
    listening?.remove();
    listening = null;
    value = false;
  };

  return {
    get: () => value,
    subscribe: (onChange) => {
      readers.add(onChange);
      if (readers.size === 1) {
        start();
      }
      return () => {
        readers.delete(onChange);
        if (readers.size === 0) {
          stop();
        }
      };
    },
  };
}

/** «Reduce Motion» on iOS, «Remove animations» on Android. */
export const reduceMotion = systemSetting(
  () => AccessibilityInfo.isReduceMotionEnabled(),
  "reduceMotionChanged",
);

/** «Reduce Transparency» (iOS). */
export const reduceTransparency = systemSetting(
  () => AccessibilityInfo.isReduceTransparencyEnabled(),
  "reduceTransparencyChanged",
);

/** «Increase Contrast» (iOS). */
export const darkerSystemColors = systemSetting(
  () => AccessibilityInfo.isDarkerSystemColorsEnabled(),
  "darkerSystemColorsChanged",
);

/** «High contrast text» (Android). */
export const highTextContrast = systemSetting(
  () => AccessibilityInfo.isHighTextContrastEnabled(),
  "highTextContrastChanged",
);

/** A setting's value, drawn again when it changes. */
export function useSystemSetting(setting: SystemSetting): boolean {
  return useSyncExternalStore(setting.subscribe, setting.get, setting.get);
}
