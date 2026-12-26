/**
 * The safety check-in (TASK-597, ADR-0463, docs/API.md «Safety check-in»):
 * a back-by time and up to three contacts on a live share; if the activity
 * is not ended in time, or the phone does not move for 20 minutes, the
 * server asks «Are you OK?» and then warns the contacts. Mirrors
 * services/api/shaperoute_api/safety_checkins.py.
 */

import type { LiveView, Person } from "./index.ts";

/** The user's choices of 2026-12-08 (tasks/TASK-597.md, choices 1 and 2). */
export const SAFETY_STILL_AFTER_S = 20 * 60;
export const SAFETY_ANSWER_WITHIN_S = 5 * 60;
export const SAFETY_CONTACTS_MAX = 3;
/** «I'm OK» to a late back-by time gives this much more, in minutes. */
export const SAFETY_SNOOZE_MIN = 30;
export const SAFETY_EXTEND_MIN_MAX = 120;
export const SAFETY_SAVED_CONTACTS_MAX = 10;
/** The contacts' link works this long after the warning. */
export const SAFETY_ALERT_LINK_LIFE_S = 24 * 60 * 60;
/** Between the page's address and the token of the contacts' link. */
export const SAFETY_ALERT_PREFIX = "c.";

export const SAFETY_CHECKIN_STATES = [
  "armed",
  "asking",
  "alerted",
  "ok",
  "ended",
] as const;
export type SafetyCheckinState = (typeof SAFETY_CHECKIN_STATES)[number];

/** Why «Are you OK?» was asked: the back-by time passed, or no move. */
export type SafetyReason = "late" | "still";

/** POST /me/safety-contacts: fixtures/safety-contact-request.json. One of
 * the two. 201 for a new contact, 200 for one already saved. */
export type SafetyContactRequest = { public_id: string } | { email: string };

/** What a contact can still be chosen for: "pending" has not accepted yet
 * (part A4), "stopped" is an address that asked not to get MuW's emails
 * since it was saved (part A3), "left" a person who accepted and then stopped
 * being a contact (part A5, the user's choice of 2026-12-25): only "ok" can
 * be chosen. A person who declined reads as "pending": nothing says so. Left
 * out by older servers: "ok". */
export const SAFETY_CONTACT_STATES = ["ok", "pending", "stopped", "left"] as const;
export type SafetyContactState = (typeof SAFETY_CONTACT_STATES)[number];

/** A contact the account keeps: `person` on MuW, or an `email`. */
export interface SafetyContact {
  id: string;
  person: Person | null;
  email: string | null;
  state?: SafetyContactState;
}

/** GET /me/safety-contacts: fixtures/safety-contacts.json. */
export interface SafetyContacts {
  contacts: SafetyContact[];
}

/** Someone who asked the account to be their safety contact (part A4):
 * answered with POST /me/safety-requests/{id}/accept or …/decline (204).
 * The owner is never told of a «decline». After an «accept», «decline» is
 * «Stop being a contact» (part A5): the owner sees the contact as "left". */
export interface SafetyRequest {
  id: string;
  person: Person;
  asked_at: string;
}

/** GET /me/safety-requests: fixtures/safety-requests.json. */
export interface SafetyRequests {
  /** Waiting for an answer. */
  requests: SafetyRequest[];
  /** Whose safety contact the account is, until it declines. */
  accepted: SafetyRequest[];
}

/** PUT /me/live-shares/{id}/checkin: fixtures/safety-checkin-request.json. */
export interface SafetyCheckinRequest {
  /** After now, and at least 10 minutes before the live share's
   * `expires_at`: time to ask and to warn. */
  back_by: string;
  /** The phone's offset from UTC now, in minutes: the texts' times. */
  utc_offset_min: number;
  /** The app's language, for the emails to the contacts. */
  language: "en" | "de" | "it" | "es" | "fr";
  /** Ids of saved contacts, 1 to SAFETY_CONTACTS_MAX. */
  contacts: string[];
}

/** POST /me/live-shares/{id}/checkin/ok: «I'm OK»; `extend_min` is
 * «+30 min», asked already or not. A back-by time that has passed all the
 * same becomes thirty minutes from now. */
export interface SafetyOkRequest {
  extend_min?: number;
}

/** A contact of a check-in: `told` once the warning left for it, a push to
 * one of its phones or the letter. "left": a contact no more, it will not be
 * warned. */
export interface SafetyCheckinContact extends SafetyContact {
  told: boolean;
}

/** A check-in as its owner sees it: fixtures/safety-checkin.json. Its
 * contacts are copies made when armed: their `id` is their place, "1" to
 * "3". */
export interface SafetyCheckin {
  state: SafetyCheckinState;
  back_by: string;
  reason: SafetyReason | null;
  asked_at: string | null;
  alerted_at: string | null;
  contacts: SafetyCheckinContact[];
}

/** 409 of POST /me/live-shares and /me/planned-lives/{id}/start while a
 * check-in of the account is still open, also from another phone:
 * fixtures/safety-checkin-open.json. The app asks «Are you OK?»; on a yes it
 * ends that one (DELETE /me/live-shares/{share_id}/checkin, which tells
 * contacts already warned) and asks for the share again (the user's choice
 * of 2026-12-23). The code is this answer's own, not an ApiErrorCode. */
export const SAFETY_CHECKIN_OPEN = "checkin_open";
export interface SafetyCheckinOpen {
  error: {
    code: typeof SAFETY_CHECKIN_OPEN;
    message: string;
    share_id: string;
  };
}

/** Why the contacts were warned, as their page tells it. */
export interface SafetyAlert {
  username: string;
  reason: SafetyReason;
  back_by: string;
  /** For "still": since when the phone has not moved. */
  still_since: string | null;
  alerted_at: string;
  /** When the owner said «I'm OK» or «I've arrived». */
  ok_at: string | null;
  /** Which of the two. Left out by older servers: "ok". */
  ok_by?: "ok" | "arrived" | null;
}

/** GET /live/checkin?t=&after=: fixtures/safety-live-view.json. A token
 * unknown or expired: `live` has only `status`, `alert` is null. */
export interface SafetyLiveView {
  live: LiveView;
  alert: SafetyAlert | null;
}

/** The push notifications of the check-in: «Are you OK?» to who is out,
 * the warning and «… is OK» to the contacts on MuW, and to who is out again
 * when nobody is left to warn (part A6). */
export type SafetyPushKind =
  "safety_check" | "safety_alert" | "safety_ok" | "safety_no_contacts";

/** The category of «Are you OK?» (`safety_check`): the app declares it to the
 * phone with its buttons (expo-notifications, setNotificationCategoryAsync). */
export const SAFETY_CHECK_CATEGORY = "safety_check";

/** The push «… asks you to be a safety contact» (part A4): its data is
 * `{ kind: "safety_request" }`, the app opens the requests to answer. */
export interface SafetyRequestPushData {
  kind: "safety_request";
}

/** Their `data`: fixtures/safety-push-data.json. The app opens the share:
 * the recording for "safety_check" and "safety_no_contacts", the live view
 * for the others. */
export interface SafetyPushData {
  kind: SafetyPushKind;
  share_id: string;
}
