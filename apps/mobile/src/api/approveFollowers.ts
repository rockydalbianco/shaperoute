import type { ApproveFollowersSwitch } from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * «Approve followers» (TASK-459 part B, ADR-0370, docs/API.md, «Follow»):
 * GET /me/approve-followers says whether a request to follow waits for the
 * account's yes, PUT /me/approve-followers turns that on or off. Off,
 * whoever asks follows at once; turning it off accepts the requests
 * waiting. Both with the session token. An API older than part A answers
 * 404: `http_error`.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** GET /me/approve-followers: the switch as the API keeps it. */
export function fetchApproveFollowers(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<ApproveFollowersSwitch>> {
  return ask(
    baseUrl,
    "/me/approve-followers",
    { method: "GET", token },
    isApproveFollowersSwitch,
    options,
  );
}

/** PUT /me/approve-followers: on or off; the answer is the switch as kept now. */
export function saveApproveFollowers(
  baseUrl: string,
  token: string,
  on: boolean,
  options: Options = {},
): Promise<AccountOutcome<ApproveFollowersSwitch>> {
  const body: ApproveFollowersSwitch = { approve_followers: on };
  return ask(
    baseUrl,
    "/me/approve-followers",
    { method: "PUT", body, token },
    isApproveFollowersSwitch,
    options,
  );
}

export function isApproveFollowersSwitch(
  body: unknown,
): body is ApproveFollowersSwitch {
  return (
    typeof body === "object" &&
    body !== null &&
    typeof (body as Record<string, unknown>).approve_followers === "boolean"
  );
}
