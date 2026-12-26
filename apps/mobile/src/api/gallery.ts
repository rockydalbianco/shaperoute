import {
  type DrawingGallery,
  type DrawingGalleryRequest,
  GALLERY_STATES,
  type GallerySwitch,
  type GallerySwitchRequest,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";

/**
 * «Public gallery» (TASK-596 part C, ADR-0462, docs/API.md «Gallery»): the
 * account's switch (GET/PUT /me/gallery, on only with «I'm 18 or older»)
 * and how one of its own posts stands (GET/PUT /drawings/{id}/gallery, to
 * its owner only). All with the session token. An API before part A
 * answers 404: `http_error`, and nothing of the gallery shows.
 */

/**
 * On since the gallery is online (part E) and its 24-hour rule is on the
 * server (part F, server step 52), each with the user's yes: the switch
 * is in «Settings» and one's own posts have the «…» of the gallery. Off
 * (false) hides both and the app asks the API nothing of it, whatever the
 * API has: the way back, with an update of the app.
 */
export const GALLERY_ON = true;

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** GET /me/gallery: whether «Public gallery» is on. */
export function fetchGallery(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<GallerySwitch>> {
  return ask(
    baseUrl,
    "/me/gallery",
    { method: "GET", token },
    isGallerySwitch,
    options,
  );
}

/** PUT /me/gallery: on only with `adult` («I'm 18 or older»), which the
 * app asks every time; off needs nothing. */
export function saveGallery(
  baseUrl: string,
  token: string,
  on: boolean,
  options: Options = {},
): Promise<AccountOutcome<GallerySwitch>> {
  const body: GallerySwitchRequest = on
    ? { gallery: true, adult: true }
    : { gallery: false };
  return ask(
    baseUrl,
    "/me/gallery",
    { method: "PUT", body, token },
    isGallerySwitch,
    options,
  );
}

/** GET /drawings/{id}/gallery: how one's own post stands; null when it is
 * no candidate (not for everyone, no drawn route, hidden). */
export function fetchDrawingGallery(
  baseUrl: string,
  token: string,
  drawingId: string,
  options: Options = {},
): Promise<AccountOutcome<DrawingGallery>> {
  return ask(
    baseUrl,
    `/drawings/${encodeURIComponent(drawingId)}/gallery`,
    { method: "GET", token },
    isDrawingGallery,
    options,
  );
}

/** PUT /drawings/{id}/gallery: «Remove from gallery» (false) or «Show in
 * gallery» (true); the answer is how the post stands now. */
export function saveDrawingGallery(
  baseUrl: string,
  token: string,
  drawingId: string,
  inGallery: boolean,
  options: Options = {},
): Promise<AccountOutcome<DrawingGallery>> {
  const body: DrawingGalleryRequest = { in_gallery: inGallery };
  return ask(
    baseUrl,
    `/drawings/${encodeURIComponent(drawingId)}/gallery`,
    { method: "PUT", body, token },
    isDrawingGallery,
    options,
  );
}

export function isGallerySwitch(body: unknown): body is GallerySwitch {
  return (
    typeof body === "object" &&
    body !== null &&
    typeof (body as Record<string, unknown>).gallery === "boolean"
  );
}

export function isDrawingGallery(body: unknown): body is DrawingGallery {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const gallery = (body as Record<string, unknown>).gallery;
  return gallery === null || (GALLERY_STATES as readonly unknown[]).includes(gallery);
}
