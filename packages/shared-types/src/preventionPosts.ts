// A «Prevention» routine done, as a post (TASK-634 part C, ADR-0481,
// docs/API.md, «Prevention posts»; the API's prevention_posts.py).
//
// A member finishes one of the five routines of «Prevention» and leaves
// «Post to Feed» on: a drawing without a run, as a stretching routine
// posted, that says the zone, the minutes and the exercises done. The
// routines are the app's: the API knows the five zones and checks the
// shape of the exercises' keys, not each key. Nothing about pain or health
// is in it. With the switch off the phone sends nothing.

/** `source` of a drawing that is a «Prevention» routine posted. */
export const PREVENTION_SOURCE = "prevention" as const;
/** What an app says in X-MuW-Reads to receive one (fixtures/reads.json). */
export const PREVENTION_READ = "prevention" as const;

/** The five zones (the user's choice of 2026-12-21), as the app names them. */
export const PREVENTION_ZONES = [
  "shoulder",
  "knee",
  "lowerBack",
  "ankle",
  "hip",
] as const;
export type PreventionZone = (typeof PREVENTION_ZONES)[number];

export const PREVENTION_MINUTES_MAX = 60;
/** A routine has six exercises; room for a longer one later. */
export const PREVENTION_EXERCISES_MAX = 12;
/** An exercise's key, of the stretching or of «Prevention». */
export const PREVENTION_EXERCISE_PATTERN = /^[A-Za-z0-9_]{1,40}$/;

/** Who can see one: never «Only me». */
export const PREVENTION_POST_VISIBILITIES = ["everyone", "followers"] as const;
export type PreventionPostVisibility = (typeof PREVENTION_POST_VISIBILITIES)[number];

/** What was done, as the post shows it. */
export interface PreventionDone {
  zone: PreventionZone;
  /** How long it took, 1 to 60. */
  minutes: number;
  /** The keys of the exercises done, in order: 1 to 12. */
  exercises: string[];
}

/** PUT /me/prevention-posts/{key}: the post as it should be now, the key
 * made by the phone as a run's; made and published the first time.
 * fixtures/prevention-post-request.json. */
export interface PreventionPostRequest {
  /** Kept the first time only: sent again, the post keeps what it was made
   * with. */
  prevention: PreventionDone;
  /** Its owner's line, at most 500 characters; null or empty: none. */
  description?: string | null;
  visibility: PreventionPostVisibility;
}

/** A routine done and posted as its owner has it: GET and PUT
 * /me/prevention-posts/{key}; 404 without one; 409 when another post of the
 * account has the key. fixtures/my-prevention-post.json. */
export interface MyPreventionPost {
  key: string;
  /** What the others open it with: GET /drawings/{id}. */
  id: string;
  description: string | null;
  visibility: PreventionPostVisibility;
  published_at: string;
  /** As it was posted. */
  prevention: PreventionDone;
}
