/**
 * The «Gallery» link of the home page (TASK-596 part D, ADR-0462): hidden
 * until the gallery has pages. The gallery's builder writes none under 12
 * drawings, so /gallery/ answers 404 until then, and the link appears by
 * itself when the server's step turns the gallery on (docs/DEPLOY.md).
 *
 * The link has no address in the page (it would point at a page the site
 * does not have yet): it gets GALLERY_PATH when it is shown.
 *
 * One HEAD to this same site, with nothing in it: no cookie, no referrer,
 * no redirect followed, no cache. Any answer but 200, or no answer, leaves
 * the link hidden.
 */

export const GALLERY_PATH = "/gallery/";

export const GALLERY_REQUEST = Object.freeze({
  method: "HEAD",
  credentials: "omit",
  cache: "no-store",
  redirect: "error",
  referrerPolicy: "no-referrer",
});

/** Whether the gallery has pages; false on any error. */
export async function galleryOpen(fetcher = globalThis.fetch) {
  try {
    const answer = await fetcher(GALLERY_PATH, GALLERY_REQUEST);
    return answer.status === 200;
  } catch {
    return false;
  }
}

/** Shows `link` when the gallery has pages; leaves it hidden otherwise. */
export async function showGalleryLink(link, fetcher = globalThis.fetch) {
  if (!link) {
    return false;
  }
  const open = await galleryOpen(fetcher);
  if (open) {
    link.setAttribute("href", GALLERY_PATH);
    link.hidden = false;
  }
  return open;
}
