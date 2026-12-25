import { currentOwner, onOwnerChange } from "../account/currentOwner";
import { CYCLE_ON } from "./cycleSwitch";
import { phoneOnlyKept } from "./phoneOnlyFile";

/**
 * What the user chose for «My cycle» (TASK-673 part A1, ADR-0491): all off
 * until she turns each on. Kept like the log (`cycleLog.ts`): on this phone
 * only, for the account signed in, out of the phone's backup. That someone
 * turned the section on says something of her too.
 */
export type CycleSettings = {
  /** She turned «My cycle» on in the settings (choice 3): off for everyone
   * until then, and nobody is asked their sex. */
  on: boolean;
  /** «I understand» was pressed on the first screen (choice 5c): without it
   * no estimated ovulation, fertile days or phase is shown. */
  understood: boolean;
  /** «Remind me before my period» (choice 7). */
  reminder: boolean;
  /** «Read my period days from Apple Health» (choice 9). */
  healthRead: boolean;
  /** «Lock this section» (choice 8). */
  locked: boolean;
};

export const NO_CYCLE_SETTINGS: CycleSettings = {
  on: false,
  understood: false,
  reminder: false,
  healthRead: false,
  locked: false,
};

/** Inside the folder of `phoneOnlyFile.ts`; the name does not say what the
 * file holds (the Coordinatore's condition 5). */
export const CYCLE_SETTINGS_FILE = "days-settings.json";

/** What of `data` are settings: only a plain `true` turns one on. */
export function cycleSettingsFrom(data: unknown): CycleSettings {
  if (typeof data !== "object" || data === null) {
    return NO_CYCLE_SETTINGS;
  }
  const raw = data as Record<string, unknown>;
  return {
    on: raw.on === true,
    understood: raw.understood === true,
    reminder: raw.reminder === true,
    healthRead: raw.healthRead === true,
    locked: raw.locked === true,
  };
}

const settingsFile = phoneOnlyKept(CYCLE_SETTINGS_FILE);

/** The settings of the account signed in; all off when none were kept and
 * with nobody signed in. */
export function loadCycleSettings(): CycleSettings {
  return cycleSettingsFrom(settingsFile.load());
}

let current: CycleSettings | null = null;
const listeners = new Set<() => void>();

/** The settings now; read from the phone on first use. */
export function appCycleSettings(): CycleSettings {
  if (current === null) {
    current = loadCycleSettings();
  }
  return current;
}

function tell(): void {
  for (const listener of listeners) {
    listener();
  }
}

// Another account signed in, or none: what was read is not theirs.
onOwnerChange(() => {
  current = null;
  tell();
});

export function subscribeCycleSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Keeps the settings for the account signed in; whether the phone kept
 * them. With nobody signed in nothing is kept. */
export function saveCycleSettings(settings: CycleSettings): boolean {
  if (currentOwner() === null) {
    return false;
  }
  const kept = cycleSettingsFrom(settings);
  current = kept;
  tell();
  return settingsFile.save(kept);
}

/** Forgets what was read, not what is on the phone: after a delete, and for
 * the tests. */
export function forgetCycleSettings(): void {
  current = null;
  tell();
}

/**
 * Whether anything of «My cycle» shows: the switch is on, somebody is
 * signed in (an account is for people of at least 16) and she turned the
 * section on. The one question every screen asks before it reads the log.
 * With the switch off the phone is not even asked for her settings.
 */
export function cycleShown(
  settings?: CycleSettings,
  switchedOn: boolean = CYCLE_ON,
): boolean {
  if (!switchedOn || currentOwner() === null) {
    return false;
  }
  return (settings ?? appCycleSettings()).on;
}
