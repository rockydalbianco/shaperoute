/**
 * Live cheers (TASK-592 part B, ADR-0456, docs/API.md «Il tifo dal vivo»):
 * one tap of who sees somebody active, and the thanks at the end. Mirrors
 * services/api/shaperoute_api/live_cheers.py.
 */

import type { Person } from "./index.ts";

/** The four ready cheers; never a free text. */
export const LIVE_CHEERS = ["bravo", "go", "clap", "fire"] as const;
export type LiveCheerKind = (typeof LIVE_CHEERS)[number];

/** One sender's next cheer to the same activity: 429 with Retry-After before. */
export const LIVE_CHEER_EVERY_S = 300;
/** The owner's phone is told at most this often; the cheers in between are
 * summed in one notification. */
export const LIVE_CHEER_ALERT_EVERY_S = 30;
/** Who cheered is kept this long, then deleted. */
export const LIVE_CHEER_KEPT_DAYS = 7;
/** One sender, to everybody: 429 beyond. */
export const LIVE_CHEERS_PER_MINUTE_MAX = 20;
/** Cheers in one answer of GET /me/live-shares/{id}/cheers, the newest. */
export const LIVE_CHEER_LINES_MAX = 50;

/** POST /users/{public_id}/live-cheers: fixtures/live-cheer-request.json.
 * To a person, not to a share: 404 when the sender does not see it active. */
export interface LiveCheerRequest {
  cheer: LiveCheerKind;
}

/** Its answer, 201: fixtures/live-cheer-sent.json. */
export interface LiveCheerSent {
  cheer: LiveCheerKind;
  /** When the same activity takes the sender's next cheer, ISO 8601. */
  again_at: string;
}

/** One cheer, as who received it reads it. */
export interface LiveCheer {
  id: string;
  person: Person;
  cheer: LiveCheerKind;
  at: string;
}

/** GET /me/live-shares/{id}/cheers?after=: fixtures/live-cheers.json.
 * `after` is the id of the last cheer read. */
export interface LiveCheers {
  /** In their order; none while the cheers are muted. */
  cheers: LiveCheer[];
  /** How many people cheered this activity, muted or not. */
  people: number;
  muted: boolean;
  /** Everybody who cheered so far was thanked. */
  thanked: boolean;
}

/** GET and PUT /me/live-cheers: fixtures/live-cheer-pref.json. The switch
 * of «Settings»: cheers silent for every activity. */
export interface LiveCheerPref {
  muted: boolean;
}

/** What a notification of a cheer carries: the activity it was sent to. */
export interface LiveCheerPushData {
  kind: "live_cheer" | "live_cheer_many";
  share_id: string;
}
