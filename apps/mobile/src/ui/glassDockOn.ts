import { isPreview } from "../updates/channel";

/**
 * The switch of the glass buttons while an activity is recorded (TASK-690
 * parts A and B, ADR-0441): the dock with «Pause» and «Stop», the ring that
 * fills round «Stop», the glass on the buttons of a set and of a rest. One
 * switch for the gym and the run, so they change together. Off on the
 * stores' build, where every screen is as it was, until the user has tried
 * it; on in the testers' preview.
 */
export const GLASS_DOCK_ON: boolean = false;

export function glassDockOn(): boolean {
  return GLASS_DOCK_ON || isPreview();
}
