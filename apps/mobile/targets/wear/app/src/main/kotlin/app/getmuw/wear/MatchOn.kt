package app.getmuw.wear

/**
 * The match's buttons on the Wear OS wrist (TASK-552 part F3, ADR-0436):
 * off until the user has tried them on a watch, as the phone's
 * WATCH_MATCH_ON (src/watch/watchMatchOn.ts). Off, a match sport is a
 * workout like the others and no match message is sent.
 */
const val WEAR_MATCH_ON = false
