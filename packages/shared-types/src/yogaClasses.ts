import type { Person } from "./index.ts";

/**
 * Live yoga classes held by teachers, the free trial classes first
 * (TASK-548, ADR-0432, docs/API.md «Yoga classes»): a teacher approved by
 * hand publishes a class with a day, a time, its seats and the link to its
 * own video call; the others book a seat and find the link from
 * YOGA_CLASS_LINK_BEFORE_MIN before the start to its end. No price and no
 * payment yet. Mirrors services/api/shaperoute_api/yoga_classes.py.
 */

export const YOGA_CLASS_TITLE_MAX = 80;
export const YOGA_CLASS_ABOUT_MAX = 300;
export const YOGA_CLASS_LINK_MAX = 500;
export const YOGA_CLASS_MINUTES_MIN = 15;
export const YOGA_CLASS_MINUTES_MAX = 180;
/** 1 is a class for one. */
export const YOGA_CLASS_SEATS_MAX = 50;
/** The link goes out this many minutes before the start. */
export const YOGA_CLASS_LINK_BEFORE_MIN = 15;

export const YOGA_CLASS_LEVELS = ["gentle", "moderate", "intense"] as const;
export type YogaClassLevel = (typeof YOGA_CLASS_LEVELS)[number];

/** The language spoken in the class: one of the app's. */
export const YOGA_CLASS_LANGUAGES = ["en", "de", "it", "es", "fr"] as const;
export type YogaClassLanguage = (typeof YOGA_CLASS_LANGUAGES)[number];

/** `upcoming` until the start, `live` to the end, then `over`; `cancelled`
 * whenever it was cancelled. */
export const YOGA_CLASS_STATUSES = ["upcoming", "live", "over", "cancelled"] as const;
export type YogaClassStatus = (typeof YOGA_CLASS_STATUSES)[number];

/** The teacher of a class: name, picture and two lines. */
export interface YogaTeacher extends Person {
  about: string | null;
}

/** A class, in the list and alone (GET /yoga-classes/{id}). */
export interface YogaClass {
  id: string;
  title: string;
  about: string | null;
  /** In UTC: the app shows it in the phone's time zone. */
  starts_at: string;
  minutes: number;
  level: YogaClassLevel;
  language: YogaClassLanguage;
  seats: number;
  booked: number;
  seats_left: number;
  status: YogaClassStatus;
  teacher: YogaTeacher;
  i_booked: boolean;
  /** Who asks is its teacher. */
  mine: boolean;
  /** YOGA_CLASS_LINK_BEFORE_MIN before the start, in UTC. */
  link_opens_at: string;
  /** The teacher's video call: only for who booked and for the teacher,
   * from `link_opens_at` to the end of a class not cancelled; else null. */
  link: string | null;
}

/** GET /yoga-classes: not over and not cancelled, the nearest first. */
export interface YogaClasses {
  classes: YogaClass[];
}

/** GET /me/yoga-classes: for «Today» and for the teacher's own list. */
export interface MyYogaClasses {
  /** Booked and not over, a cancelled one included. */
  booked: YogaClass[];
  /** Held by who asks, not over and not cancelled. */
  teaching: YogaClass[];
}

/** GET /me/yoga-teacher: whether who asks may publish classes. */
export interface YogaTeacherMe {
  teacher: boolean;
  about: string | null;
}

/** GET /yoga-classes/{id}/bookings, for its teacher: name and picture of
 * who booked, never the e-mail. */
export interface YogaClassBookings {
  people: Person[];
  total: number;
}

/** POST /yoga-classes (201 `YogaClass`), a teacher only. */
export interface YogaClassRequest {
  title: string;
  about?: string | null;
  /** With its offset, from 30 minutes to 60 days from now. */
  starts_at: string;
  minutes: number;
  level: YogaClassLevel;
  language: YogaClassLanguage;
  seats: number;
  /** https:// only, YOGA_CLASS_LINK_MAX at most. */
  link: string;
  /**
   * The phone's key of this class (TASK-569, ADR-0445), made when the form
   * of a new class opens: sent again with a try after a timeout, the API
   * gives back the class made the first time. Matches CLIENT_KEY_PATTERN
   * (groupChat.ts); left out, every POST is a new class. Only for an API
   * with migration 0107: an API of before answers 422 to it.
   */
  client_key?: string;
}

/** PUT /yoga-classes/{id}: all of the class, before the start. A link left
 * out stays as saved; the seats never fewer than who booked. */
export interface YogaClassChange extends Omit<YogaClassRequest, "link" | "client_key"> {
  link?: string | null;
}
