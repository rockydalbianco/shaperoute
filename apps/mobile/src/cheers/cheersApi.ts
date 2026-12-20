import {
  LIVE_CHEERS,
  type LiveCheerKind,
  type LiveCheerRequest,
  type LiveCheerSent,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../api/accounts";
import { isRecord, isString } from "../api/guards";

/**
 * The cheers of who watches somebody active (TASK-592 part E1, ADR-0456,
 * docs/API.md «Il tifo dal vivo»): one of the four ready cheers to a
 * person, never to a live, with the session token. The server finds the
 * activity the sender sees now; a 404 says there is none to cheer.
 */

export type CheersApi = {
  baseUrl: string;
  token: string;
  fetchFn?: typeof fetch;
  key?: string | null;
};

/** POST /users/{public_id}/live-cheers. */
export function sendCheer(
  api: CheersApi,
  publicId: string,
  cheer: LiveCheerKind,
): Promise<AccountOutcome<LiveCheerSent>> {
  const body: LiveCheerRequest = { cheer };
  return ask(
    api.baseUrl,
    `/users/${encodeURIComponent(publicId)}/live-cheers`,
    { method: "POST", body, token: api.token },
    isLiveCheerSent,
    { fetchFn: api.fetchFn, key: api.key },
  );
}

function isCheerKind(value: unknown): value is LiveCheerKind {
  return (LIVE_CHEERS as readonly unknown[]).includes(value);
}

export function isLiveCheerSent(body: unknown): body is LiveCheerSent {
  return (
    isRecord(body) &&
    isCheerKind(body.cheer) &&
    isString(body.again_at) &&
    Number.isFinite(Date.parse(body.again_at))
  );
}
