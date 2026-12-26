import { isPreview } from "../updates/channel";

/**
 * «My cycle» (TASK-673 part A, ADR-0491). On only in the testers' preview,
 * for the user's trial of the page on the phone (the user's yes of
 * 2026-12-25); off for everybody else.
 *
 * In the preview the section's files are still inside the phone's backup,
 * whatever the first screen says: the trial is made with made-up dates, and
 * ends with «Delete all my cycle data». For everybody the section goes on
 * only on the native build that keeps those files out of the backup, with
 * the privacy lines online and another yes of the user.
 *
 * Apart from `cycleSwitch.ts`, which the estimates read and which must need
 * nothing of the app.
 */
export const CYCLE_ON: boolean = isPreview();
