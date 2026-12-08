/**
 * What MuW in the browser does not have (TASK-594, ADR-0460): the list the
 * user confirmed on 2026-12-08, in one place. A computer has no GPS in a
 * pocket, no watch on a wrist, no Health app: what needs one is not shown
 * there, rather than shown and failing.
 *
 * Nothing in the app reads this yet; the screens will, each in the part
 * that brings it to the web. On the phone nothing is ever hidden by this
 * file.
 */

/** A part of the app that only a phone has. */
export const PHONE_ONLY = [
  /** Recording an activity live: GPS, voice, the Live Activity. */
  "liveRecording",
  /** Apple Watch and Wear OS. */
  "watch",
  /** Apple Health and Health Connect: steps, heart, sleep, calories. */
  "health",
  /** Push notifications and reminders. */
  "push",
  /** The phone's contacts, to find friends. */
  "contacts",
  /** Maps saved on the phone, and the engine that draws on them. */
  "offlineMaps",
  /** Vibration, screen brightness, keeping the screen on. */
  "deviceFeel",
  /** Over-the-air updates: a browser always loads the latest app. */
  "updates",
] as const;

export type PhoneOnly = (typeof PHONE_ONLY)[number];

/**
 * Adverts in the browser: off until the company exists (the user's choice
 * of 2026-10-09, confirmed for the web on 2026-12-08). While this is false
 * no advertising script is loaded and no request goes to an ad network.
 */
export const WEB_ADS_ON = false;

/** How one signs in from the browser, for now: email and password only.
 * Apple and Google need the user's own setup on the web, and come later. */
export const WEB_SIGN_IN = ["email"] as const;

/** `Platform.OS` in the browser. */
export const WEB = "web";

/** True when `part` is not shown on `platform`: in the browser only. */
export function isHiddenOnWeb(part: PhoneOnly, platform: string): boolean {
  return platform === WEB && PHONE_ONLY.includes(part);
}

/**
 * True when adverts are shown on `platform`. The phone decides for itself
 * elsewhere (`src/ads`); in the browser the switch decides, and it is off.
 */
export function adsShownOnWeb(platform: string, on: boolean = WEB_ADS_ON): boolean {
  return platform === WEB && on;
}
