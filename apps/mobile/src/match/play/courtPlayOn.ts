import { isPreview } from "../../updates/channel";

/**
 * The playing screen of the matches (TASK-552 part N, the user's «la
 * registrazione è più per la corsa» of 2026-12-23): on for
 * everybody since the user tried it. Off, a match keeps the cards of the
 * recording but in the testers' preview.
 */
export const COURT_PLAY_ON: boolean = true;

export function courtPlayOn(): boolean {
  return COURT_PLAY_ON || isPreview();
}
