/**
 * «Public gallery» (TASK-596, ADR-0462, docs/API.md «Gallery»): the GPS art
 * of the members who asked for it, on a public page of the site. Mirrors
 * services/api/shaperoute_api/gallery.py.
 */

/** How a drawing stands in the gallery, told only to its owner (GET
 * /drawings/{id}/gallery; the drawings themselves say nothing): in; soon,
 * let in but its activity ended less than 24 hours ago (part F, the user's
 * choice of 2026-12-10); out, taken out with «Remove from gallery»;
 * waiting, a word, a photo or a hand drawing not looked at yet; kept_out,
 * looked at and left out. Null: no candidate. */
export const GALLERY_STATES = ["in", "soon", "out", "waiting", "kept_out"] as const;
export type GalleryState = (typeof GALLERY_STATES)[number];

/** GET /me/gallery and the answer of PUT: fixtures/gallery-switch.json. Off
 * for every account from the start. */
export interface GallerySwitch {
  gallery: boolean;
}

/** PUT /me/gallery. Turning it on without `adult` («I'm 18 or older»,
 * asked each time) is refused (422). */
export interface GallerySwitchRequest {
  gallery: boolean;
  adult?: boolean;
}

/** PUT /drawings/{id}/gallery, by the drawing's owner only (else 404). */
export interface DrawingGalleryRequest {
  in_gallery: boolean;
}

/** GET /drawings/{id}/gallery and the answer of PUT, to the owner only
 * (else 404): fixtures/drawing-gallery.json. */
export interface DrawingGallery {
  gallery: GalleryState | null;
}
