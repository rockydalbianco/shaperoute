/**
 * The stretching routines of an account and their posts (TASK-466 part E,
 * ADR-0378, docs/API.md «Stretching routines» and «Routine posts»).
 * Mirrors services/api/shaperoute_api/stretch_routines.py and
 * routine_posts.py.
 *
 * A routine is a name and up to 20 exercises in order, each held 20, 30, 45
 * or 60 seconds (per side, when it has two); an account keeps up to 20. The
 * exercises are the phone's keys: the API keeps them without knowing the
 * list, so an app that does not know one leaves it out and says to update.
 *
 * Posted in the Feed it is a drawing without a run that carries a copy of
 * the routine as it was when it was posted: sent again, the post keeps that
 * copy and only its line and who sees it change; changing or deleting the
 * routine leaves the post as it was. Only an app that says `routines` in
 * X-MuW-Reads receives one (reads.json), in GET /feed, GET
 * /users/{id}/drawings and GET /drawings/{id}: `source` is `routine`, the
 * copy is in `routine`, and it has no activity, no line and no photos.
 * «Save to my routines» copies it with PUT /me/stretch-routines/{key}, «Do
 * this routine» saves a stretching session (stretchSession.ts): no route of
 * their own.
 */

/** `source` of a routine posted. */
export const ROUTINE_SOURCE = "routine" as const;
/** The value an app says in X-MuW-Reads to receive the routines posted. */
export const ROUTINES_READ = "routines" as const;
/** At most this many routines an account; one more is refused (422). */
export const STRETCH_ROUTINES_MAX = 20;
/** At most this many exercises a routine. */
export const STRETCH_ROUTINE_ITEMS_MAX = 20;
/** 1–40 characters. */
export const STRETCH_ROUTINE_NAME_MAX = 40;
/** How long an exercise may be held, per side when it has two. */
export const STRETCH_ROUTINE_SECONDS = [20, 30, 45, 60] as const;
export type StretchRoutineSeconds = (typeof STRETCH_ROUTINE_SECONDS)[number];
/** An exercise's key on the phone: letters, digits and `_`. */
export const STRETCH_ROUTINE_EXERCISE_PATTERN = /^[A-Za-z0-9_]{1,40}$/;
/** Never «Only me». */
export const ROUTINE_POST_VISIBILITIES = ["everyone", "followers"] as const;
export type RoutinePostVisibility = (typeof ROUTINE_POST_VISIBILITIES)[number];

/** An exercise of a routine. */
export interface StretchRoutineItem {
  /** Its key on the phone (`quad`, `catCow`…). */
  exercise: string;
  /** How long it is held, per side when it has two. */
  seconds: StretchRoutineSeconds;
}

/** A routine as a post shows it, and as «Save to my routines» copies it. */
export interface StretchRoutinePosted {
  name: string;
  /** 1 to 20, in order. */
  items: StretchRoutineItem[];
}

/** PUT /me/stretch-routines/{key}: a routine of
 * fixtures/stretch-routines.json without its key; 201 the first time, then
 * 200; 422 for one more than 20. */
export interface StretchRoutineRequest extends StretchRoutinePosted {
  /** 0–100; the list is in this order, then by key. */
  position?: number;
  /** When the phone last changed it: an older one does not replace it. */
  updated_at: string;
}

/** A routine as kept. */
export interface StretchRoutine extends StretchRoutineRequest {
  key: string;
  position: number;
}

/** GET /me/stretch-routines: fixtures/stretch-routines.json. */
export interface StretchRoutines {
  routines: StretchRoutine[];
}

/** PUT /me/routine-posts/{key}: the post as it should be now, the key made
 * by the phone as a run's; made and published the first time.
 * fixtures/routine-post-request.json. */
export interface RoutinePostRequest {
  /** Kept the first time only: sent again, the post keeps the routine it
   * was made with. */
  routine: StretchRoutinePosted;
  /** Its owner's line, at most 500 characters; null or empty: none. */
  description?: string | null;
  visibility: RoutinePostVisibility;
}

/** A routine posted as its owner has it: GET and PUT
 * /me/routine-posts/{key}; 404 without one; 409 when another post of the
 * account has the key. fixtures/my-routine-post.json. */
export interface MyRoutinePost {
  key: string;
  /** What the others open it with: GET /drawings/{id}. */
  id: string;
  description: string | null;
  visibility: RoutinePostVisibility;
  published_at: string;
  /** As it was posted. */
  routine: StretchRoutinePosted;
}
