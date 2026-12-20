import { type AccountOutcome, ask } from "./accounts";

/**
 * «Remove my tag» (TASK-567 part F, the user's choice of 2026-12-05):
 * DELETE /drawings/{id}/tags/me takes the account of the session out of the
 * people tagged in a post. 204 also when it was not tagged any more; a post
 * it may not see, or an API older than part F1: `http_error`. The author is
 * not told and may tag it again.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isNothing(body: unknown, status: number): body is null {
  return status === 204 && body === null;
}

/** DELETE /drawings/{drawingId}/tags/me. */
export function removeMyTag(
  baseUrl: string,
  token: string,
  drawingId: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    `/drawings/${encodeURIComponent(drawingId)}/tags/me`,
    { method: "DELETE", token },
    isNothing,
    options,
  );
}
