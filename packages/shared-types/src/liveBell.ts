/**
 * The «started» bell (TASK-592 part C, ADR-0456, docs/API.md «La campanella
 * «è partito»»): who follows somebody may ask to be told when that person
 * goes live. Mirrors services/api/shaperoute_api/live_bells.py.
 */

/** The same person's bell rings at most once in this many hours. */
export const LIVE_BELL_EVERY_H = 24;

/** GET /users/{public_id}/live-bell: fixtures/live-bell.json. Off for
 * everybody at first; PUT turns it on (only on somebody one follows: 422
 * otherwise), DELETE off, both 204. */
export interface LiveBell {
  /** The reader is told when this person goes live. */
  on: boolean;
}

/** What the notification «{name} started: {sport}» carries: the share the
 * app opens, as the live of somebody followed. Never a position or a
 * place. */
export interface LiveStartedPushData {
  kind: "live_started";
  share_id: string;
}
