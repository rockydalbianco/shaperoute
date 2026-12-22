/**
 * Car rides for an outing of a group (TASK-626, ADR-0478): who goes says «I
 * can drive» with the free seats, or «I need a ride»; the members who go
 * agree on the rest in the group chat. Never a place, an address or a phone
 * number: only who, which of the two and the seats. Mirrors
 * services/api/shaperoute_api/group_run_rides.py.
 */

import type { GroupRunStatus, Person } from "./index.ts";

/** «I can drive» or «I need a ride». */
export type RideKind = "drive" | "need";

/**
 * PUT /group-runs/{id}/ride: one's own ride, written or replaced. `seats`
 * only for "drive": 1 to 8 for a first offer, 0 («Full») only when changing
 * one; none for "need". fixtures/group-run-ride-request.json.
 */
export interface GroupRunRideRequest {
  kind: RideKind;
  seats?: number;
}

/** One ride, as the members who go see it. */
export interface GroupRunRide {
  person: Person;
  kind: RideKind;
  /** The free seats, 0 to 8, for "drive"; null for "need". */
  seats: number | null;
  mine: boolean;
}

/**
 * GET /group-runs/{id}/rides, and the answer to the PUT: the rides of the
 * outing for who asks. 403 for who is not in the outing's group, 404 for an
 * outing not seen. fixtures/group-run-rides.json.
 */
export interface GroupRunRides {
  status: GroupRunStatus;
  /** Who asks goes and the outing has not started: only then the lists. */
  may_ride: boolean;
  /** Who drives, in the order they said it. */
  drivers: GroupRunRide[];
  /** Who needs a ride, in the order they said it. */
  looking: GroupRunRide[];
  /** One's own ride, also past the lists' cap; null for none. */
  mine: GroupRunRide | null;
}
