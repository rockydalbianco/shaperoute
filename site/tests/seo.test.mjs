/**
 * What search engines, chat apps and phones read of the site (TASK-588):
 * robots.txt, the sitemap, the icons, the languages of each page, the link
 * that jumps to the content, the privacy's contents. Node only.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { TEXTS as LIVE_TEXTS } from "../live/texts.js";
import { deletionPages } from "../tools/make_account_deletion.mjs";
import { CONTENTS, privacyPages, sectionIds } from "../tools/make_privacy.mjs";
import { firstSentence, LANGUAGES, supportPages } from "../tools/make_support.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ONLINE = "https://getmuw.app/";
const PAGES = { ...(await privacyPages()), ...supportPages(), ...deletionPages() };

/** Width and height of a PNG, from its header. */
function pngSize(bytes) {
  assert.equal(bytes.subarray(1, 4).toString("latin1"), "PNG");
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

test("robots.txt lets everything be read and names the sitemap", () => {
  const robots = readFileSync(join(SITE, "robots.txt"), "utf8");
  assert.match(robots, /^User-agent: \*$/m);
  // `live/` and `p/` say `noindex` themselves: a Disallow would hide that, and
  // keep some chat apps from making the card of a post's link.
  assert.doesNotMatch(robots, /Disallow/);
  assert.match(robots, /^Sitemap: https:\/\/getmuw\.app\/sitemap\.xml$/m);
});

test("the sitemap lists the home page and every page in five languages, and nothing else", () => {
  const sitemap = readFileSync(join(SITE, "sitemap.xml"), "utf8");
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const expected = [ONLINE, ...Object.keys(PAGES).map((path) => ONLINE + path.replace(/index\.html$/, ""))];
  assert.deepEqual([...urls].sort(), [...expected].sort());
  for (const url of urls) {
    assert.ok(existsSync(join(SITE, url.slice(ONLINE.length), "index.html")), url);
    assert.doesNotMatch(url, /\/(live|p)\//);
  }
});

test("the icons phones and browsers ask for are pictures, not SVG", () => {
  const touch = readFileSync(join(SITE, "assets", "apple-touch-icon.png"));
  assert.deepEqual(pngSize(touch), [180, 180]);
  const ico = readFileSync(join(SITE, "favicon.ico"));
  // One picture: a 32×32 PNG inside the ICO.
  assert.deepEqual([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)], [0, 1, 1]);
  const offset = ico.readUInt32LE(18);
  assert.equal(ico.readUInt32LE(14), ico.length - offset);
  assert.deepEqual(pngSize(ico.subarray(offset)), [32, 32]);
  const home = readFileSync(join(SITE, "index.html"), "utf8");
  assert.match(home, /<link rel="apple-touch-icon" href="assets\/apple-touch-icon\.png" \/>/);
});

test("a link to the home page in a chat shows a picture (TASK-588 F1)", () => {
  const home = readFileSync(join(SITE, "index.html"), "utf8");
  const meta = (name) => home.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1];
  assert.equal(meta("og:url"), ONLINE);
  assert.equal(meta("og:image"), `${ONLINE}p/link-card.png`);
  // Approved by the user on 2026-12-08.
  assert.equal(meta("og:image:alt"), "The heart of the MuW logo drawn as a route on streets.");
  assert.equal(meta("twitter:card"), "summary_large_image");
  assert.match(home, /<link rel="canonical" href="https:\/\/getmuw\.app\/" \/>/);
  assert.ok(readFileSync(join(SITE, "p", "link-card.png")).length < 80_000, "the card stays light");
});

test("each page names itself in the other languages, and they name it back", () => {
  for (const [path, html] of Object.entries(PAGES)) {
    const here = ONLINE + path.replace(/index\.html$/, "");
    const alternates = Object.fromEntries(
      [...html.matchAll(/<link rel="alternate" hreflang="([a-z-]+)" href="([^"]+)" \/>/g)].map((m) => [m[1], m[2]]),
    );
    assert.deepEqual(Object.keys(alternates).sort(), [...LANGUAGES.map((l) => l.code), "x-default"].sort(), path);
    const lang = html.match(/<html lang="([a-z]+)">/)[1];
    assert.equal(alternates[lang], here, `${path} names itself`);
    for (const [code, url] of Object.entries(alternates)) {
      if (code === "x-default") {
        continue;
      }
      const other = PAGES[`${url.slice(ONLINE.length)}index.html`];
      assert.ok(other, url);
      assert.ok(other.includes(`hreflang="${lang}" href="${here}"`), `${url} names ${path} back`);
    }
  }
});

test("every page has the link to its content in its language, and a description of words it already has", () => {
  // Approved by the user on 2026-12-08 (docs/tasks/TASK-588.md, «Domande» 1).
  const skip = { en: "Skip to the content", it: "Vai al contenuto", de: "Zum Inhalt springen", fr: "Aller au contenu", es: "Ir al contenido" };
  for (const [path, html] of Object.entries(PAGES)) {
    const lang = html.match(/<html lang="([a-z]+)">/)[1];
    assert.equal(LIVE_TEXTS[lang].skip, skip[lang]);
    assert.ok(html.includes(`<a class="skip" href="#main">${skip[lang]}</a>`), path);
    assert.ok(html.includes('<main id="main">'), path);
    const description = html.match(/<meta name="description" content="([^"]+)" \/>/)?.[1];
    assert.ok(description, `${path} has a description`);
    const words = description.replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
    const body = html.slice(html.indexOf("<body>")).replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
    assert.ok(body.includes(words.replace(/:$/, "")), `${path}: «${words}» is not on the page`);
  }
  assert.equal(firstSentence("Need help? Write to us:"), "Need help?");
  assert.equal(firstSentence("Write to us:"), "Write to us");
});

test("the privacy starts with its contents, and each part can be linked", () => {
  assert.deepEqual(sectionIds(["Your rights", "Ernährung", "Your rights"]), ["your-rights", "ernahrung", "your-rights-2"]);
  for (const language of LANGUAGES) {
    const path = language.code === "en" ? "privacy/index.html" : `privacy/${language.code}/index.html`;
    const html = PAGES[path];
    // Approved by the user on 2026-12-08.
    assert.ok(html.includes(`<h2 id="contents">${CONTENTS[language.code]}</h2>`), path);
    const links = [...html.matchAll(/<li><a href="#([a-z0-9-]+)">/g)].map((m) => m[1]);
    const ids = [...html.matchAll(/<section id="([a-z0-9-]+)">/g)].map((m) => m[1]);
    assert.ok(ids.length >= 20, `${path}: ${ids.length} sections`);
    assert.deepEqual(links, ids, path);
    assert.equal(new Set(ids).size, ids.length, `${path}: one id per section`);
  }
  assert.deepEqual(CONTENTS, { en: "Contents", it: "Indice", de: "Inhalt", fr: "Sommaire", es: "Índice" });
});

test("the pages written by the tools are the ones in the site", () => {
  for (const [path, html] of Object.entries(PAGES)) {
    assert.equal(readFileSync(join(SITE, path), "utf8"), html, `${path}: run the page's make_*.mjs again`);
  }
});
