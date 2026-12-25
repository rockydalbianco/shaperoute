import { isPreview } from "../../updates/channel";

/**
 * The lineup drawn on the pitch (TASK-579 part A1, ADR-0459 clarification
 * A): off on the stores' build until the user has tried it and said yes; on
 * in the testers' preview. Off, «Matches» is as before and the file on the
 * phone is never read.
 */
export const LINEUP_ON: boolean = false;

export function lineupOn(): boolean {
  return LINEUP_ON || isPreview();
}
