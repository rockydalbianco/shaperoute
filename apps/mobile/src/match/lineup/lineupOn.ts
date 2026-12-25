/**
 * The lineup drawn on the pitch (TASK-579 part A1, ADR-0459 clarification
 * A): off until the user has seen its photos and said yes. Off, «Matches»
 * is as before and the file on the phone is never read.
 */
export const LINEUP_ON: boolean = false;

export function lineupOn(): boolean {
  return LINEUP_ON;
}
