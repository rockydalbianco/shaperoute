import type { TrackPhotosSwitch } from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * «Photos of my activities» (TASK-525 part A, ADR-0422, docs/API.md, «Track
 * photos»): GET /me/track-photos says whether other members who see the
 * account's drawings are offered a photo with their line, PUT
 * /me/track-photos turns it on or off. Both with the session token. An API
 * older than part A answers 404: `http_error`.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** GET /me/track-photos: the switch as the API keeps it. */
export function fetchTrackPhotos(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<TrackPhotosSwitch>> {
  return ask(
    baseUrl,
    "/me/track-photos",
    { method: "GET", token },
    isTrackPhotosSwitch,
    options,
  );
}

/** PUT /me/track-photos: on or off; the answer is the switch as kept now. */
export function saveTrackPhotos(
  baseUrl: string,
  token: string,
  on: boolean,
  options: Options = {},
): Promise<AccountOutcome<TrackPhotosSwitch>> {
  const body: TrackPhotosSwitch = { track_photos: on };
  return ask(
    baseUrl,
    "/me/track-photos",
    { method: "PUT", body, token },
    isTrackPhotosSwitch,
    options,
  );
}

export function isTrackPhotosSwitch(body: unknown): body is TrackPhotosSwitch {
  return (
    typeof body === "object" &&
    body !== null &&
    typeof (body as Record<string, unknown>).track_photos === "boolean"
  );
}
