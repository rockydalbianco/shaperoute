/**
 * The public gallery on the site (TASK-596 part D, ADR-0462): the home's
 * «Gallery» link stays hidden until /gallery/ answers 200, asks only this
 * same site and sends nothing; robots.txt names the gallery's sitemap; the
 * sports the gallery's pages write (services/api gallery_page.py, read as
 * text) are the ones the post pages write. Node only.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { GALLERY_PATH, GALLERY_REQUEST, galleryOpen, showGalleryLink } from "../gallery.js";
import { SPORTS } from "../p/texts.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = join(SITE, "..");

/** A link as the tests see it: `hidden` and its attributes. */
function aLink() {
  const attributes = {};
  return {
    hidden: true,
    attributes,
    setAttribute(name, value) {
      attributes[name] = value;
    },
  };
}

/** A fetch that answers `status`, or throws when `status` is an Error. */
function answering(status) {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    if (status instanceof Error) {
      throw status;
    }
    return { status };
  };
  return { calls, fetcher };
}

test("the link is in the home's nav, hidden from the start, before the last link", () => {
  const home = readFileSync(join(SITE, "index.html"), "utf8");
  const nav = home.match(/<nav class="top__nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
  // No address until it is shown: the site has no /gallery/ of its own.
  assert.match(nav, /<a data-gallery-link hidden>Gallery<\/a>/);
  // On a phone the nav keeps only its last link: that stays «Get the app».
  assert.match(nav, /<a href="#get">Get the app<\/a>\s*$/);
  const main = readFileSync(join(SITE, "main.js"), "utf8");
  assert.match(main, /showGalleryLink\(find\("\[data-gallery-link\]"\)\)/);
});

test("only a 200 shows the link", async () => {
  for (const status of [404, 403, 500, 301, 0]) {
    const link = aLink();
    assert.equal(await showGalleryLink(link, answering(status).fetcher), false);
    assert.equal(link.hidden, true, String(status));
    assert.deepEqual(link.attributes, {});
  }
  const link = aLink();
  assert.equal(await showGalleryLink(link, answering(200).fetcher), true);
  assert.equal(link.hidden, false);
  assert.deepEqual(link.attributes, { href: GALLERY_PATH });
  // No link on the page: nothing asked.
  const none = answering(200);
  assert.equal(await showGalleryLink(null, none.fetcher), false);
  assert.equal(none.calls.length, 0);
});

test("a network error leaves the link hidden", async () => {
  const link = aLink();
  const offline = answering(new TypeError("Failed to fetch"));
  assert.equal(await showGalleryLink(link, offline.fetcher), false);
  assert.equal(link.hidden, true);
  assert.deepEqual(link.attributes, {});
  assert.equal(await galleryOpen(offline.fetcher), false);
});

test("the request goes to this same site and sends nothing", async () => {
  const { calls, fetcher } = answering(200);
  await galleryOpen(fetcher);
  assert.equal(calls.length, 1);
  const [{ url, options }] = calls;
  // A path: the browser sends it to the page's own site, nowhere else.
  assert.equal(url, GALLERY_PATH);
  assert.match(url, /^\/[a-z/]+$/);
  assert.deepEqual(options, {
    method: "HEAD",
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
    referrerPolicy: "no-referrer",
  });
  assert.equal(options, GALLERY_REQUEST);
  assert.ok(Object.isFrozen(GALLERY_REQUEST));
  assert.equal("body" in options, false);
  assert.equal("headers" in options, false);
});

test("robots.txt names the gallery's sitemap too", () => {
  const robots = readFileSync(join(SITE, "robots.txt"), "utf8");
  assert.match(robots, /^Sitemap: https:\/\/getmuw\.app\/sitemap\.xml$/m);
  assert.match(robots, /^Sitemap: https:\/\/getmuw\.app\/gallery\/sitemap\.xml$/m);
});

test("the server's copy of the site (DEPLOY.md F.14) takes gallery.js", () => {
  // Without it main.js fails to load, and the whole home page with it.
  const deploy = readFileSync(join(REPO, "docs", "DEPLOY.md"), "utf8");
  const line = deploy.match(/git archive origin\/main ((?:site\/\S+ ?)+)\|/);
  assert.ok(line[1].split(/\s+/).includes("site/gallery.js"));
});

test("the gallery's pages name the sports as the post pages do", () => {
  const page = readFileSync(join(REPO, "services/api/shaperoute_api/gallery_page.py"), "utf8");
  const block = page.match(/SPORTS: dict\[str, str\] = \{([\s\S]*?)\n\}/);
  assert.ok(block, "gallery_page.py has no SPORTS");
  const gallery = Object.fromEntries(
    [...block[1].matchAll(/"([a-z_]+)": "([^"]+)"/g)].map((m) => [m[1], m[2]]),
  );
  // Sports with a drawn route only: a match or a gym session never enters.
  assert.ok(Object.keys(gallery).length >= 20);
  for (const [id, name] of Object.entries(gallery)) {
    assert.equal(name, SPORTS.en[id], id);
  }
});

test("the gallery's App Store link is the site's", () => {
  const page = readFileSync(join(REPO, "services/api/shaperoute_api/gallery_page.py"), "utf8");
  const config = readFileSync(join(SITE, "config.js"), "utf8");
  const url = page.match(/APP_STORE_URL = "([^"]+)"/)[1];
  assert.ok(config.includes(`"${url}"`), url);
});
