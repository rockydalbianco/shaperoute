import { File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";

import { BARS, PLATES } from "./plates";

/**
 * The bar and the plates of the user's gym (TASK-623 part A, choices D1
 * and D2 of 2026-12-18): a 20 kg bar (45 lb) and every plate to start
 * with; touching «Per side» changes them. Kept on this phone only, for all
 * exercises, one setup for kg and one for lb. The plates kept are those
 * turned off, so a plate a later version adds starts on.
 */

export const BAR_SETUP_FILE = "gym-bar-setup.json";

export type UnitSetup = { bar: number; off: readonly number[] };
export type BarSetup = Readonly<Record<"kg" | "lb", UnitSetup>>;

export const DEFAULT_SETUP: BarSetup = {
  kg: { bar: BARS.kg[0], off: [] },
  lb: { bar: BARS.lb[0], off: [] },
};

function unitOf(data: unknown, unit: "kg" | "lb"): UnitSetup {
  const fallback = DEFAULT_SETUP[unit];
  if (typeof data !== "object" || data === null) {
    return fallback;
  }
  const { bar, off } = data as Record<string, unknown>;
  return {
    bar: typeof bar === "number" && BARS[unit].includes(bar) ? bar : fallback.bar,
    off: Array.isArray(off)
      ? off.filter(
          (p): p is number => typeof p === "number" && PLATES[unit].includes(p),
        )
      : [],
  };
}

/** What a kept file holds, anything else left at the start. */
export function setupOf(data: unknown): BarSetup {
  const record =
    typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};
  return { kg: unitOf(record.kg, "kg"), lb: unitOf(record.lb, "lb") };
}

/** The plates on in `setup`, largest first. */
export function platesOn(setup: UnitSetup, unit: "kg" | "lb"): number[] {
  return PLATES[unit].filter((p) => !setup.off.includes(p));
}

function load(): BarSetup {
  try {
    const file = new File(Paths.document, BAR_SETUP_FILE);
    if (!file.exists) {
      return DEFAULT_SETUP;
    }
    return setupOf(JSON.parse(file.textSync()));
  } catch {
    return DEFAULT_SETUP;
  }
}

let current: BarSetup | null = null;
const listeners = new Set<() => void>();

function kept(): BarSetup {
  if (current === null) {
    current = load();
  }
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The setup now: the one kept, or the start. */
export function barSetup(): BarSetup {
  return kept();
}

/** Keeps the setup of `unit`; a phone that refuses to keep it still has it
 * until the app closes. */
export function rememberSetup(unit: "kg" | "lb", setup: UnitSetup): void {
  const next = setupOf({ ...kept(), [unit]: setup });
  try {
    const file = new File(Paths.document, BAR_SETUP_FILE);
    file.create({ overwrite: true });
    file.write(JSON.stringify(next));
  } catch {
    // The setup still holds while the app is open.
  }
  current = next;
  for (const listener of listeners) {
    listener();
  }
}

/** The setup, following each change. */
export function useBarSetup(): BarSetup {
  return useSyncExternalStore(subscribe, kept, kept);
}

/** Forgets what was read from the phone: for the tests. */
export function resetBarSetupForTests(): void {
  current = null;
}
