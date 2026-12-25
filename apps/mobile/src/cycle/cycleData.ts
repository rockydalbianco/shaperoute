import { currentOwner } from "../account/currentOwner";
import { CYCLE_SETTINGS_FILE, forgetCycleSettings } from "./cycleSettings";
import { CYCLE_LOG_FILE, forgetCycleLog } from "./cycleStore";
import { forgetPhoneOnly } from "./phoneOnlyFile";

/**
 * Deleting what «My cycle» keeps (TASK-673 part A1, ADR-0491, rule 10):
 * the log and the settings, each with the copy it is written through. There
 * is nothing else of the section on the phone, and nothing anywhere else.
 */

/**
 * Deletes from this phone all that «My cycle» kept for the account `owner`:
 * for «Delete all my cycle data», for an account deleted, and for a number
 * that now is somebody else's (`account/phoneOwners.ts`).
 *
 * True only when nothing is left on the phone. The log goes first, and the
 * settings only once it is gone: if the phone refuses, the section stays as
 * it was, her days still showing, and nothing looks deleted that is not.
 */
export function forgetCycleOf(owner: number): boolean {
  const gone =
    forgetPhoneOnly(CYCLE_LOG_FILE, owner) &&
    forgetPhoneOnly(CYCLE_SETTINGS_FILE, owner);
  if (owner === currentOwner()) {
    // What was read goes too: the next read finds what the phone still has.
    forgetCycleLog();
    forgetCycleSettings();
  }
  return gone;
}

/**
 * «Delete all my cycle data», for the account signed in: days, flow,
 * symptoms, notes and the section's settings, which are then as on the
 * first day (the section off, «I understand» not pressed). Whether nothing
 * is left on the phone; false with nobody signed in.
 */
export function deleteAllCycleData(): boolean {
  const owner = currentOwner();
  return owner === null ? false : forgetCycleOf(owner);
}
