import { File, Paths } from "expo-file-system";

import { type AccountOutcome, ask, authHeaders } from "./accounts";
import { apiKey, keyHeaders } from "./apiUrl";
import { isNullable, isNonNegativeNumber, isRecord, isString } from "./guards";

/**
 * «Download my data» (TASK-574 part C, ADR-0447, docs/API.md «Account»):
 * POST /me/data-copy asks the server for a copy of everything the account
 * holds, one a day (429 `too_many_requests` for a second); the server
 * writes the ZIP in its queue and sends the push `data_copy_ready`. GET
 * /me/data-copy says where it stands; GET /me/data-copy/file downloads it,
 * for its owner only, until it expires 7 days later. A copy that fails is
 * forgotten: the state goes back to `none`, with no push.
 */

/** The state of the account's latest copy, as the API answers it. */
export type DataCopy = {
  state: "none" | "preparing" | "ready";
  /** The ZIP's size, once ready. */
  bytes: number | null;
  /** Until when it can be downloaded, once ready (ISO 8601). */
  expires_at: string | null;
};

type Options = { fetchFn?: typeof fetch; key?: string | null };

const STATES: readonly string[] = ["none", "preparing", "ready"];

export function isDataCopy(body: unknown): body is DataCopy {
  return (
    isRecord(body) &&
    isString(body.state) &&
    STATES.includes(body.state) &&
    isNullable(isNonNegativeNumber)(body.bytes) &&
    isNullable(isString)(body.expires_at)
  );
}

/** GET /me/data-copy. */
export function dataCopyState(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<DataCopy>> {
  return ask(
    baseUrl,
    "/me/data-copy",
    { method: "GET", token },
    (body, status): body is DataCopy => status === 200 && isDataCopy(body),
    options,
  );
}

/** POST /me/data-copy: 202 `preparing`; 429 for a second one in a day. */
export function askDataCopy(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<DataCopy>> {
  return ask(
    baseUrl,
    "/me/data-copy",
    { method: "POST", token },
    (body, status): body is DataCopy => status === 202 && isDataCopy(body),
    options,
  );
}

/** Downloads `url` into `fileUri` with `headers`; rejects when it cannot. */
export type Download = (
  url: string,
  fileUri: string,
  headers: Record<string, string>,
) => Promise<void>;

const fetchFile: Download = async (url, fileUri, headers) => {
  await File.downloadFileAsync(url, new File(fileUri), { headers, idempotent: true });
};

/** The ZIP's name on the phone: as the server names it, by the day. */
export function copyFileName(now: Date): string {
  return `muw-data-${now.toISOString().slice(0, 10)}.zip`;
}

/**
 * GET /me/data-copy/file into the app's cache folder, which the system may
 * empty: the share sheet takes it from there. The file's address, or null
 * when it could not be downloaded (no connection, gone, not ready).
 */
export async function downloadDataCopy(
  baseUrl: string,
  token: string,
  {
    key = apiKey(),
    download = fetchFile,
    now = new Date(),
    folder = Paths.cache.uri,
  }: { key?: string | null; download?: Download; now?: Date; folder?: string } = {},
): Promise<string | null> {
  const fileUri = `${folder.replace(/\/$/, "")}/${copyFileName(now)}`;
  try {
    await download(`${baseUrl}/me/data-copy/file`, fileUri, {
      ...keyHeaders(key),
      ...authHeaders(token),
    });
    return fileUri;
  } catch {
    return null;
  }
}
