import type { GroupOutingDetail, OutingInviteRequest } from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../api/accounts";
import { fetchMessages } from "../api/messages";
import { groupRunProblem } from "../groupRuns/GroupRunForm";
import { isGroupRunDetail } from "../groupRuns/groupRunsApi";
import { t } from "../i18n";

/**
 * «Invite» (TASK-592 part E4b, ADR-0456, docs/API.md «Invite to an
 * outing»): the outing proposed to somebody, made on the server with its
 * message in the chat, or not at all.
 */

export type InviteApi = {
  baseUrl: string;
  token: string;
  fetchFn?: typeof fetch;
  key?: string | null;
};

/**
 * Whether `publicId` may be invited: only in a conversation already open
 * (the user's choice 26). Reading its page marks nothing as read. Anything
 * else, no answer included, is no.
 */
export async function mayInvite(api: InviteApi, publicId: string): Promise<boolean> {
  const { baseUrl, token, fetchFn, key } = api;
  const page = await fetchMessages(baseUrl, token, publicId, null, { fetchFn, key });
  return page.kind === "ok" && page.value.state === "open";
}

/** POST /users/{public_id}/outing-invites. The same one sent again answers
 * the outing there already. */
export function sendOutingInvite(
  api: InviteApi,
  publicId: string,
  body: OutingInviteRequest,
): Promise<AccountOutcome<GroupOutingDetail>> {
  const { baseUrl, token, fetchFn, key } = api;
  return ask(
    baseUrl,
    `/users/${encodeURIComponent(publicId)}/outing-invites`,
    { method: "POST", body, token },
    isGroupRunDetail,
    { fetchFn, key },
  );
}

/** What the API said, as the form shows it. The most in a day is hours
 * away: never «Wait 1380 minutes». */
export function inviteProblem(outcome: AccountOutcome<unknown>): string | null {
  if (outcome.kind === "api_error" && outcome.code === "too_many_requests") {
    return t("You've sent too many invites in a day. Try again later.");
  }
  return groupRunProblem(outcome);
}
