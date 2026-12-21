import type {
  GroupRunAttended,
  GroupRunAttendedPerson,
  GroupRunFittingActivity,
  GroupRunsAttendedCounts,
  GroupRunStatus,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../../api/accounts";
import { isRecord } from "../../api/guards";
import { isPerson } from "../../api/people";

/**
 * «Who was there» of the API (TASK-612 part A, ADR-0476), read without
 * trusting the answer. Only the members of the outing's group read it: for
 * anyone else, and for an API of before, the address says 404 and the app
 * shows nothing.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

const STATUSES: readonly GroupRunStatus[] = [
  "upcoming",
  "started",
  "over",
  "cancelled",
];

function isPoint(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((v) => typeof v === "number" && Number.isFinite(v))
  );
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function isAttendedPerson(body: unknown): body is GroupRunAttendedPerson {
  return (
    isRecord(body) &&
    isPerson(body.person) &&
    typeof body.activity === "string" &&
    typeof body.distance_m === "number" &&
    Array.isArray(body.line) &&
    body.line.every(isPoint) &&
    (body.post_id === null || typeof body.post_id === "string") &&
    typeof body.mine === "boolean" &&
    typeof body.may_remove === "boolean"
  );
}

export function isFittingActivity(body: unknown): body is GroupRunFittingActivity {
  return (
    isRecord(body) &&
    typeof body.key === "string" &&
    typeof body.activity === "string" &&
    typeof body.distance_m === "number" &&
    typeof body.started_at === "string" &&
    !Number.isNaN(Date.parse(body.started_at))
  );
}

export function isGroupRunAttended(body: unknown): body is GroupRunAttended {
  return (
    isRecord(body) &&
    STATUSES.includes(body.status as GroupRunStatus) &&
    isCount(body.count) &&
    Array.isArray(body.people) &&
    body.people.every(isAttendedPerson) &&
    typeof body.may_add === "boolean" &&
    Array.isArray(body.fitting) &&
    body.fitting.every(isFittingActivity)
  );
}

export function isGroupRunsAttendedCounts(
  body: unknown,
): body is GroupRunsAttendedCounts {
  return (
    isRecord(body) &&
    Array.isArray(body.outings) &&
    body.outings.every(
      (one) =>
        isRecord(one) && typeof one.group_run_id === "string" && isCount(one.count),
    )
  );
}

function nothing(_body: unknown, status: number): _body is null {
  return status === 204;
}

function attendedPath(groupRunId: string, tail = ""): string {
  return `/group-runs/${encodeURIComponent(groupRunId)}/attended${tail}`;
}

/** GET /group-runs/{id}/attended: who was there, and what who asks may add. */
export function fetchAttended(
  baseUrl: string,
  token: string,
  groupRunId: string,
  options: Options = {},
): Promise<AccountOutcome<GroupRunAttended>> {
  return ask(
    baseUrl,
    attendedPath(groupRunId),
    { method: "GET", token },
    isGroupRunAttended,
    options,
  );
}

/** «Yes», or «I was there» with one activity (PUT): who was there after. */
export function addAttended(
  baseUrl: string,
  token: string,
  groupRunId: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<GroupRunAttended>> {
  return ask(
    baseUrl,
    attendedPath(groupRunId),
    { method: "PUT", body: { key }, token },
    isGroupRunAttended,
    options,
  );
}

/** «No» to «Was this the outing?»: that activity is not offered again. */
export function refuseAttended(
  baseUrl: string,
  token: string,
  groupRunId: string,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    attendedPath(groupRunId, "/no"),
    { method: "POST", body: { key }, token },
    nothing,
    options,
  );
}

/** «Remove my activity», or, with `publicId`, the admin's «Remove from the
 * outing» of another's. */
export function removeAttended(
  baseUrl: string,
  token: string,
  groupRunId: string,
  publicId: string | null,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    attendedPath(
      groupRunId,
      publicId === null ? "" : `/${encodeURIComponent(publicId)}`,
    ),
    { method: "DELETE", token },
    nothing,
    options,
  );
}

/** GET /groups/{id}/outings/attended: how many were there, outing by outing. */
export function fetchAttendedCounts(
  baseUrl: string,
  token: string,
  groupId: string,
  options: Options = {},
): Promise<AccountOutcome<GroupRunsAttendedCounts>> {
  return ask(
    baseUrl,
    `/groups/${encodeURIComponent(groupId)}/outings/attended`,
    { method: "GET", token },
    isGroupRunsAttendedCounts,
    options,
  );
}
