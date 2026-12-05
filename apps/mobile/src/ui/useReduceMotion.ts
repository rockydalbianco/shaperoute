import { reduceMotion, useSystemSetting } from "./systemPrefs";

/**
 * Whether the phone asks for less motion («Reduce Motion» on iOS, «Remove
 * animations» on Android): then the app's micro-animations stay still
 * (TASK-339, ADR-0293). Followed after; until the phone has answered,
 * motion is on, as the setting is for most. One question and one listener
 * for the whole app (`systemPrefs.ts`, TASK-535 part F): a component that
 * mounts after the answer has it from its first frame.
 */
export function useReduceMotion(): boolean {
  return useSystemSetting(reduceMotion);
}
