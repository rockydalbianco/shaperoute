/**
 * «Who was there» (TASK-612, ADR-0476): an outing of a group that started
 * keeps the activities of who came, each one added only by its owner's
 * «Yes», by id and never copied. The members see the name, the photo and
 * the activity's sport, distance and line; never a time, a pace or a heart
 * rate. Mirrors services/api/shaperoute_api/group_run_attended.py.
 */

import type { GroupRunStatus, LatLon, Person } from "./index.ts";

/**
 * PUT /group-runs/{id}/attended («Yes», «I was there») and POST
 * /group-runs/{id}/attended/no («No»): one of the asker's activities, by its
 * key (GET /me/activities).
 */
export interface GroupRunAttendedRequest {
  key: string;
}

/** One who was there, as the members see it. */
export interface GroupRunAttendedPerson {
  person: Person;
  activity: string;
  distance_m: number;
  /** The activity's track, simplified, for the outing's map. */
  line: LatLon[];
  /** Its post, only when who asks sees it in the Feed already. */
  post_id: string | null;
  mine: boolean;
  /** Its owner; the admin and the co-admins of the group for the others. */
  may_remove: boolean;
}

/** An activity of the asker's own that fits the outing, not added and not
 * refused: «Was this the outing?». Only its owner ever sees it. */
export interface GroupRunFittingActivity {
  key: string;
  activity: string;
  distance_m: number;
  started_at: string;
}

/**
 * GET /group-runs/{id}/attended, and the answer to the PUT: «Who was
 * there», for the members of the outing's group (404 for anyone else).
 * fixtures/group-run-attended.json.
 */
export interface GroupRunAttended {
  status: GroupRunStatus;
  count: number;
  /** Empty before the start and for an outing cancelled. */
  people: GroupRunAttendedPerson[];
  /** Who asks may add an activity now: started, not cancelled, within
   * 30 days, and none of its activities on the outing yet. */
  may_add: boolean;
  /** Its activities that fit, the newest first; empty when it may not add. */
  fitting: GroupRunFittingActivity[];
}

/** How many were there at one outing. */
export interface GroupRunAttendedCount {
  group_run_id: string;
  count: number;
}

/**
 * GET /groups/{id}/outings/attended: how many were there at each outing of
 * the group that started, as who asks sees them, also from outside the
 * group (the user's choice D3). fixtures/group-runs-attended-counts.json.
 */
export interface GroupRunsAttendedCounts {
  outings: GroupRunAttendedCount[];
}
