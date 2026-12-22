import type {
  GroupRunRide,
  GroupRunRideRequest,
  GroupRunRides,
  GroupRunStatus,
  RideKind,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../../api/accounts";
import { isRecord } from "../../api/guards";
import { isPerson } from "../../api/people";

/**
 * The car rides of an outing (TASK-626 part A, ADR-0478), read without
 * trusting the answer. Only the members of the outing's group read them:
 * for anyone else the API says 403, for an outing not seen and an API of
 * before 404, and the app shows nothing.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** The most free seats a driver offers (the user's choice D2). */
export const MAX_SEATS = 8;

const STATUSES: readonly GroupRunStatus[] = [
  "upcoming",
  "started",
  "over",
  "cancelled",
];

function isSeats(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_SEATS
  );
}

export function isRide(body: unknown): body is GroupRunRide {
  return (
    isRecord(body) &&
    isPerson(body.person) &&
    ((body.kind === "drive" && isSeats(body.seats)) ||
      (body.kind === "need" && body.seats === null)) &&
    typeof body.mine === "boolean"
  );
}

function isRidesOf(value: unknown, kind: RideKind): value is GroupRunRide[] {
  return Array.isArray(value) && value.every((one) => isRide(one) && one.kind === kind);
}

export function isGroupRunRides(body: unknown): body is GroupRunRides {
  return (
    isRecord(body) &&
    STATUSES.includes(body.status as GroupRunStatus) &&
    typeof body.may_ride === "boolean" &&
    isRidesOf(body.drivers, "drive") &&
    isRidesOf(body.looking, "need") &&
    (body.mine === null || isRide(body.mine))
  );
}

function nothing(_body: unknown, status: number): _body is null {
  return status === 204;
}

function path(groupRunId: string, tail: string): string {
  return `/group-runs/${encodeURIComponent(groupRunId)}${tail}`;
}

/** GET /group-runs/{id}/rides: who drives, who needs a ride, one's own. */
export function fetchRides(
  baseUrl: string,
  token: string,
  groupRunId: string,
  options: Options = {},
): Promise<AccountOutcome<GroupRunRides>> {
  return ask(
    baseUrl,
    path(groupRunId, "/rides"),
    { method: "GET", token },
    isGroupRunRides,
    options,
  );
}

/** «I can drive» with the free seats, «I need a ride», or the seats
 * changed (PUT): the rides after. */
export function putRide(
  baseUrl: string,
  token: string,
  groupRunId: string,
  ride: GroupRunRideRequest,
  options: Options = {},
): Promise<AccountOutcome<GroupRunRides>> {
  return ask(
    baseUrl,
    path(groupRunId, "/ride"),
    { method: "PUT", body: ride, token },
    isGroupRunRides,
    options,
  );
}

/** «Remove»: one's own ride goes; twice is once (204). */
export function removeRide(
  baseUrl: string,
  token: string,
  groupRunId: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    path(groupRunId, "/ride"),
    { method: "DELETE", token },
    nothing,
    options,
  );
}
