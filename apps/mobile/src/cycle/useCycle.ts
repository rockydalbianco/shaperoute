import { useSyncExternalStore } from "react";

import { type CycleLog } from "./cycleLog";
import {
  appCycleSettings,
  type CycleSettings,
  subscribeCycleSettings,
} from "./cycleSettings";
import { appCycleLog, subscribeCycleLog } from "./cycleStore";

/**
 * What «My cycle» keeps, for a screen (TASK-673 part A2, ADR-0491): read
 * from the phone on first use, and again when it changes or another account
 * signs in. Only a screen that is shown calls these: with the section
 * switched off nothing reads the files.
 */

/** The settings of the account signed in; all off with nobody signed in. */
export function useCycleSettings(): CycleSettings {
  return useSyncExternalStore(subscribeCycleSettings, appCycleSettings);
}

/** The log of the account signed in; empty with nobody signed in. */
export function useCycleLog(): CycleLog {
  return useSyncExternalStore(subscribeCycleLog, appCycleLog);
}
