import { currentOwner, onOwnerChange } from "../account/currentOwner";
import { type CycleLog, cycleLogFrom } from "./cycleLog";
import { phoneOnlyKept } from "./phoneOnlyFile";

/**
 * Where the log of «My cycle» is kept (TASK-673 part A1, ADR-0491, the
 * user's choice 2 «Sì, solo telefono»). Health data: on this phone only,
 * for the account signed in, in the folder the phone's backup leaves out
 * (`phoneOnlyFile.ts`). It never goes to the server, to the AI, to a post,
 * to a log or to an advert, and no other account on the same phone reads
 * it. Nothing of it is written with nobody signed in.
 */

/** Inside the folder of `phoneOnlyFile.ts`; the name does not say what the
 * file holds (the Coordinatore's condition 5). */
export const CYCLE_LOG_FILE = "days.json";

/** The file of the account signed in, written through a copy beside it: a
 * write cut short leaves the log of before. */
const logFile = phoneOnlyKept(CYCLE_LOG_FILE);

/** The log of the account signed in; empty when none was kept, when neither
 * the file nor its copy reads, and with nobody signed in. */
export function loadCycleLog(): CycleLog {
  return cycleLogFrom(logFile.load());
}

let current: CycleLog | null = null;
const listeners = new Set<() => void>();

/** The log now; read from the phone on first use. */
export function appCycleLog(): CycleLog {
  if (current === null) {
    current = loadCycleLog();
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

export function subscribeCycleLog(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Keeps the log for the account signed in; whether the phone kept it. A
 * phone that refuses still has it until the app closes; with nobody signed
 * in nothing is kept, not even until then. */
export function saveCycleLog(log: CycleLog): boolean {
  if (currentOwner() === null) {
    return false;
  }
  const kept = cycleLogFrom(log);
  current = kept;
  tell();
  return logFile.save(kept);
}

/** Forgets what was read, not what is on the phone: after a delete, and for
 * the tests, which each start from their files. */
export function forgetCycleLog(): void {
  current = null;
  tell();
}
