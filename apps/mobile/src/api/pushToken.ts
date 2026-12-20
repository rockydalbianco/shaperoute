import type {
  PushTokenForgetRequest,
  PushTokenRequest,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * This phone's push token on the API (TASK-262, docs/API.md, «Push
 * notifications»): PUT /me/push-token keeps it with the account of the
 * session, POST /me/push-token/forget takes it back (TASK-567 part D: the
 * token in the body, out of the access log). All answer 204. An API older
 * than TASK-262 has none: `http_error`.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isNothing(body: unknown, status: number): body is null {
  return status === 204 && body === null;
}

/** PUT /me/push-token: the account of `token` is notified on this phone. */
export function keepPushToken(
  baseUrl: string,
  token: string,
  request: PushTokenRequest,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    "/me/push-token",
    { method: "PUT", body: request, token },
    isNothing,
    options,
  );
}

/**
 * POST /me/push-token/forget: this phone is notified no more. An API older
 * than TASK-567 part C1 has no such route (`http_error`, a 404 or a 405):
 * then DELETE /me/push-token/{token}, as before.
 */
export async function forgetPushToken(
  baseUrl: string,
  token: string,
  pushToken: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  const body: PushTokenForgetRequest = { token: pushToken };
  const gone = await ask(
    baseUrl,
    "/me/push-token/forget",
    { method: "POST", body, token },
    isNothing,
    options,
  );
  if (gone.kind !== "api_error" || gone.code !== "http_error") {
    return gone;
  }
  return ask(
    baseUrl,
    `/me/push-token/${encodeURIComponent(pushToken)}`,
    { method: "DELETE", token },
    isNothing,
    options,
  );
}
