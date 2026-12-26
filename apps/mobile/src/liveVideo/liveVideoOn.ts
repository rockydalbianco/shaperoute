/**
 * The video of a live inside MuW (TASK-667, ADR-0486): off. Part A is only
 * a trial page on the testers' build (`LiveVideoTrialEntry`), which does not
 * read this. From part B «Add a video» in «Sharing live» and the player in
 * the Live page show with it; it is turned on by one line and an update of
 * the app at part E, with the user's yes.
 */
export const LIVE_VIDEO_ON: boolean = false;

/** What the app's screens ask. */
export function liveVideoOn(): boolean {
  return LIVE_VIDEO_ON;
}
