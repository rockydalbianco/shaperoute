import type { LiveBell } from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../api/accounts";
import { isRecord } from "../api/guards";
import type { CheersApi } from "./cheersApi";

/**
 * The «started» bell (TASK-592 part E3, ADR-0456, docs/API.md «La
 * campanella «è partito»»): who follows somebody asks to be told when that
 * person goes live. Off for everybody at first, person by person.
 */

function bellPath(publicId: string): string {
  return `/users/${encodeURIComponent(publicId)}/live-bell`;
}

/** GET /users/{public_id}/live-bell. */
export function readLiveBell(
  api: CheersApi,
  publicId: string,
): Promise<AccountOutcome<LiveBell>> {
  return ask(
    api.baseUrl,
    bellPath(publicId),
    { method: "GET", token: api.token },
    isLiveBell,
    { fetchFn: api.fetchFn, key: api.key },
  );
}

/** PUT (on) or DELETE (off) /users/{public_id}/live-bell: 204. A 422 says
 * the person is not followed (a request not yet accepted too). */
export function turnLiveBell(
  api: CheersApi,
  publicId: string,
  on: boolean,
): Promise<AccountOutcome<null>> {
  return ask(
    api.baseUrl,
    bellPath(publicId),
    { method: on ? "PUT" : "DELETE", token: api.token },
    isEmpty,
    { fetchFn: api.fetchFn, key: api.key },
  );
}

function isEmpty(body: unknown, status: number): body is null {
  return status === 204 && body === null;
}

export function isLiveBell(body: unknown): body is LiveBell {
  return isRecord(body) && typeof body.on === "boolean";
}
