/**
 * The page of a post's link (TASK-455, ADR-0382): the id it asks with, what
 * an answer of GET /post becomes, the words it says, and that it shows
 * nothing a link should not. `cd site && npm test`.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { fill, LANGUAGES, TEXTS as LIVE_TEXTS } from "../live/texts.js";
import { API, boundsOf } from "../live/view.js";
import { SPORTS, TEXTS } from "../p/texts.js";
import {
  appBarOf,
  bearingOf,
  distanceOf,
  factsOf,
  ID_PATTERN,
  idFromHash,
  isPost,
  lineOf,
  outcomeOf,
  postUrl,
  RETRY_AFTER_MS,
  titleOf,
} from "../p/view.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = join(SITE, "..");
const PAGE = join(SITE, "p");
const read = (...parts) => readFileSync(join(...parts), "utf8");
/** The example the API's test_post_links.py validates too. */
const FIXTURE = JSON.parse(read(REPO, "packages", "shared-types", "fixtures", "post-link.json"));
const ID = FIXTURE.id;

test("the id comes from the `#`, and only a drawing's id is asked for", () => {
  assert.match(ID, ID_PATTERN);
  assert.equal(idFromHash(`#${ID}`), ID);
  assert.equal(idFromHash(ID), ID);
  assert.equal(idFromHash(`#${ID.toUpperCase()}`), ID);
  for (const none of ["", "#", "#nope", `#${ID}x`, `#${ID}?a=1`, "#../admin", undefined]) {
    assert.equal(idFromHash(none), null, String(none));
  }
  assert.equal(postUrl(API, ID), `https://api.getmuw.app/post?id=${ID}`);
});

test("the example is a drawing the page shows", () => {
  assert.equal(isPost(FIXTURE), true);
  assert.deepEqual(outcomeOf(200, FIXTURE, null), { kind: "shown", post: FIXTURE });
  assert.equal(titleOf(FIXTURE), "Sunday star");
  assert.equal(fill(TEXTS.en.by, { user: FIXTURE.username }), "cleo_draws drew this on MuW");
  assert.equal(factsOf(FIXTURE, SPORTS.en, "km", "en"), "Run · 4.0 km");
  assert.equal(factsOf(FIXTURE, SPORTS.it, "km", "it"), "Corsa · 4,0 km");
  assert.equal(factsOf(FIXTURE, SPORTS.en, "mi", "en"), "Run · 2.5 mi");
});

test("a drawing without a title is called by who drew it; an unknown sport is left unsaid", () => {
  assert.equal(titleOf({ ...FIXTURE, title: null }), null);
  assert.equal(titleOf({ ...FIXTURE, title: "   " }), null);
  assert.equal(factsOf({ ...FIXTURE, activity: "curling" }, SPORTS.en, "km", "en"), "4.0 km");
  assert.equal(distanceOf(-5, "km", "en"), "0.0 km");
});

test("the line goes to the map as it came, turned to [lon, lat]", () => {
  const line = lineOf(FIXTURE.track);
  assert.equal(line.geometry.type, "LineString");
  assert.equal(line.geometry.coordinates.length, FIXTURE.track.length);
  assert.deepEqual(line.geometry.coordinates[0], [FIXTURE.track[0][1], FIXTURE.track[0][0]]);
  const [[west, south], [east, north]] = boundsOf(FIXTURE.track);
  assert.ok(west < east && south < north);
});

test("the map is turned as the drawing, as the app turns its own", () => {
  // The same answers as apps/mobile/src/map/turnedMap.ts.
  assert.equal(bearingOf(30), -30);
  assert.equal(bearingOf(-45), 45);
  assert.equal(bearingOf(180), 180);
  assert.equal(bearingOf(-180), 180);
  assert.equal(bearingOf(390), -30);
  // A drawing that does not say is north up: the example, an older API.
  assert.equal(bearingOf(FIXTURE.rotation_deg), 0);
  for (const none of [undefined, null, "30", Number.NaN, Infinity, 0]) {
    assert.ok(Object.is(bearingOf(none), 0), String(none));
  }
  const script = read(PAGE, "post.js");
  assert.match(script, /const bearing = bearingOf\(post\.rotation_deg\);/);
  // The line is fitted on the turned map, not turned after.
  assert.match(script, /fitBoundsOptions: \{[^}]*\bbearing\b[^}]*\}/);
  // The compass only on a turned map.
  assert.match(script, /showCompass: turned/);
});

test("a link that opens no drawing says so, whatever the reason", () => {
  // The API answers one 404 for a drawing for its followers, a private one,
  // one whose owner turned the links off, a deleted one, an id not there.
  const none = { error: { code: "http_error", message: "No drawing with this id." } };
  assert.deepEqual(outcomeOf(404, none, null), { kind: "gone" });
  // An answer that is not a drawing draws nothing.
  for (const wrong of [undefined, null, {}, { ...FIXTURE, track: [] }, { ...FIXTURE, username: "" }]) {
    assert.deepEqual(outcomeOf(200, wrong, null), { kind: "gone" });
  }
  assert.equal(isPost({ ...FIXTURE, track: [[95, 11], [46, 11]] }), false);
});

test("every link the page opens nothing for is the same page, asked once (TASK-482 E2)", () => {
  // A post for followers or only its owner, deleted, of a hidden owner or of
  // links turned off, an id not there: the API's one 404, one outcome.
  const none = { error: { code: "http_error", message: "No drawing with this id." } };
  assert.deepEqual(outcomeOf(404, none, null), { kind: "gone" });
  assert.deepEqual(outcomeOf(404, undefined, null), { kind: "gone" });
  const script = read(PAGE, "post.js");
  // One request a link, the API's own; none for an address with no id,
  // which shows the very words of a 404.
  assert.equal(script.match(/\bfetch\(/g)?.length, 1);
  assert.match(script, /if \(id === null\) \{[^}]*showNothing\(text\.gone\);\s*return;\s*\}/);
  assert.match(script, /outcome\.kind === "gone"\) \{[^}]*showNothing\(text\.gone\);/);
  // Nothing of a post on the page: no heading, no facts, no map.
  const nothing = script.match(/function showNothing\(words, retry = false\) \{([\s\S]*?)\n\}/)?.[1];
  assert.ok(nothing, "showNothing");
  for (const cleared of [
    "clearMap();",
    "title.hidden = true;",
    'title.textContent = "";',
    'facts.textContent = "";',
    'document.title = "MuW";',
  ]) {
    assert.ok(nothing.includes(cleared), cleared);
  }
  // The card a chat app shows is fixed in the page: nothing of the post.
  assert.ok(!/setAttribute\(["']content|meta\[property=/.test(script));
});

test("too many requests wait as long as the API says; a failure asks again a few times", () => {
  assert.deepEqual(outcomeOf(429, undefined, "12"), { kind: "busy", waitMs: 12_000 });
  assert.deepEqual(outcomeOf(429, undefined, null), { kind: "busy", waitMs: 30_000 });
  assert.deepEqual(outcomeOf(429, undefined, "99999"), { kind: "busy", waitMs: 120_000 });
  for (const status of [500, 502, 503, 401]) {
    assert.deepEqual(outcomeOf(status, undefined, null), { kind: "failed" });
  }
  assert.equal(RETRY_AFTER_MS.length, 3);
});

test("when the API still does not answer the page says so and offers to ask again", () => {
  // The words the user approved on 2026-11-21; «Try again» as the app says it.
  assert.equal(TEXTS.en.failed, "We couldn't load this drawing.");
  assert.equal(TEXTS.en.retry, "Try again");
  assert.equal(TEXTS.it.failed, "Non siamo riusciti a caricare questo disegno.");
  for (const language of ["it", "de", "fr", "es"]) {
    const table = read(REPO, "apps", "mobile", "src", "i18n", `${language}.ts`);
    assert.ok(table.includes(`"Try again": "${TEXTS[language].retry}"`), language);
    // Not the words of a drawing that is gone: it may well be there.
    assert.notEqual(TEXTS[language].failed, TEXTS[language].gone, language);
  }
  const script = read(PAGE, "post.js");
  // The button is the script's own, on the page only while it is there to
  // press: the page as it comes has none to show by mistake.
  assert.ok(!read(PAGE, "index.html").includes("<button"));
  assert.match(script, /again\.className = "button post__again";/);
  assert.match(script, /if \(retry\) \{\s*facts\.after\(again\);\s*\} else \{\s*again\.remove\(\);/);
  // Only after the last wait, and the button starts the asking over.
  assert.match(
    script,
    /attempt < RETRY_AFTER_MS\.length\) \{[^}]*\} else \{[^}]*showNothing\(text\.failed, true\);/,
  );
  assert.match(script, /again\.addEventListener\("click", start\);/);
  // A drawing that came, or a link that opens none, has no button.
  assert.match(script, /function showPost\(post\) \{\s*again\.remove\(\);/);
});

test("the words are the approved ones, in the five languages", () => {
  assert.equal(TEXTS.en.by, "{user} drew this on MuW");
  assert.equal(TEXTS.en.get, "Get MuW");
  assert.equal(TEXTS.en.gone, "This post opens in the MuW app, if it's shared with you.");
  const task = read(REPO, "docs", "tasks", "TASK-455.md");
  for (const [key, words] of Object.entries(TEXTS.en)) {
    if (key !== "gone") {
      assert.ok(task.includes(`«${words}»`), `«${words}» is not in the task file`);
    }
  }
  // The one text of a link that opens nothing, approved in five languages
  // on 2026-12-17 (TASK-482 part E2).
  const e = read(REPO, "docs", "tasks", "TASK-482.md");
  for (const language of LANGUAGES) {
    const words = TEXTS[language].gone;
    assert.ok(e.includes(`«${words}»`), `«${words}» is not in TASK-482.md`);
  }
  assert.deepEqual(Object.keys(TEXTS).sort(), [...LANGUAGES].sort());
  assert.deepEqual(Object.keys(SPORTS).sort(), [...LANGUAGES].sort());
  for (const language of LANGUAGES) {
    assert.deepEqual(Object.keys(TEXTS[language]), Object.keys(TEXTS.en), language);
    assert.match(TEXTS[language].by, /\{user\}/, language);
    assert.deepEqual(Object.keys(SPORTS[language]), Object.keys(SPORTS.en), language);
    assert.ok(LIVE_TEXTS[language].privacy, language);
  }
});

test("the sports are called as the app calls them", () => {
  const sports = join(REPO, "apps", "mobile", "src", "sports");
  // A name may carry the app's context («Football@@sport»): the page shows
  // it without.
  const context = "(?:@@[a-z]+)?";
  const escaped = (name) => name.replace(/[&]/g, "\\&");
  for (const [activity, name] of Object.entries(SPORTS.en)) {
    const profile = read(sports, `${activity}.ts`);
    assert.ok(
      new RegExp(`name: (?:tLater\\()?"${escaped(name)}${context}"`).test(profile),
      `${activity}: «${name}»`,
    );
  }
  for (const language of ["it", "de", "fr", "es"]) {
    const table = read(REPO, "apps", "mobile", "src", "i18n", `${language}.ts`);
    for (const [activity, name] of Object.entries(SPORTS[language])) {
      const english = SPORTS.en[activity];
      // Snowshoes has no word of its own in the app's tables yet.
      if (activity === "snowshoeing") {
        continue;
      }
      assert.ok(
        new RegExp(`"?${escaped(english)}${context}"?:\\s*"${name}"`).test(table),
        `${language}.${activity}: «${name}»`,
      );
    }
  }
});

test("every sport of the app has its name on the page (TASK-589 A)", () => {
  const sports = join(REPO, "apps", "mobile", "src", "sports");
  const named = readdirSync(sports)
    .filter((file) => /^[a-z_]+\.ts$/.test(file))
    .map((file) => read(sports, file))
    .filter((profile) => profile.includes("name: tLater("))
    .map((profile) => profile.match(/activity: "([a-z_]+)"/)[1]);
  assert.ok(named.length >= 29, `${named.length} sports found`);
  assert.deepEqual([...named].sort(), Object.keys(SPORTS.en).sort());
});

test("the page is not for search engines, and loads only the site's own files", () => {
  const html = read(PAGE, "index.html");
  assert.match(html, /<meta name="robots" content="noindex, nofollow, noarchive" \/>/);
  assert.match(html, /<meta name="referrer" content="no-referrer" \/>/);
  const loaded = [...html.matchAll(/\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  for (const target of loaded) {
    assert.doesNotMatch(target, /^[a-z]+:|^\/\//i, `${target} comes from outside`);
  }
  // MapLibre and the map's colours are the live page's: one copy to keep.
  for (const file of ["../live/maplibre-gl.js", "../live/maplibre-gl.css", "../live/live.css", "post.css", "post.js"]) {
    assert.ok(loaded.includes(file), file);
  }
  for (const file of ["post.js", "view.js", "texts.js"]) {
    const urls = read(PAGE, file).match(/https?:\/\/[^"'`\s)]+/g) ?? [];
    assert.deepEqual(urls, [], `${file} names no address of its own`);
  }
});

test("a chat app shows the same card for every link: the approved words and the site's own picture", () => {
  const html = read(PAGE, "index.html");
  const meta = (name) =>
    html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)" />`))?.[1];
  // The words the user approved on 2026-12-17 (TASK-482 part E2): every
  // post has a link now, one with no line too.
  assert.equal(meta("og:title"), "A post on MuW");
  assert.equal(meta("og:description"), "Open the link to see it in MuW.");
  assert.equal(meta("og:site_name"), "MuW");
  assert.equal(meta("twitter:card"), "summary_large_image");
  assert.ok(meta("og:image:alt"));
  // An app that followed og:url would open the page without the id.
  assert.equal(meta("og:url"), undefined);
  assert.ok(!/rel="canonical"/.test(html));
  // The picture is the site's, beside the page the link opens.
  const types = read(REPO, "packages", "shared-types", "src", "index.ts");
  const page = types.match(/POST_LINK_PAGE = "([^"#]+)#"/)?.[1];
  assert.ok(page, "POST_LINK_PAGE");
  assert.equal(meta("og:image"), `${page}link-card.png`);
  // A PNG of the size the page says, light enough for a chat app to take.
  const picture = readFileSync(join(PAGE, "link-card.png"));
  assert.equal(picture.subarray(1, 4).toString("latin1"), "PNG");
  assert.equal(String(picture.readUInt32BE(16)), meta("og:image:width"));
  assert.equal(String(picture.readUInt32BE(20)), meta("og:image:height"));
  assert.deepEqual([picture.readUInt32BE(16), picture.readUInt32BE(20)], [1200, 630]);
  assert.ok(picture.length < 300_000, `${picture.length} bytes`);
  // Drawn here, with no map tiles and no address: nothing of a place or a post.
  const drawing = read(SITE, "tools", "link-card.html");
  assert.deepEqual(drawing.match(/https?:\/\/(?!www\.w3\.org\/2000\/svg)[^"'`\s)]+/g) ?? [], []);
});

test("on an iPhone Safari's bar names the app and is given the link, id and all", async () => {
  const { downloadUrl } = await import("../config.js");
  const link = `https://example.test/p/#${ID}`;
  // The app's number is the one «Get MuW» leads to.
  assert.equal(appBarOf(downloadUrl, link), `app-id=6820961883, app-argument=${link}`);
  assert.equal(appBarOf("https://apps.apple.com/it/app/muw/id123?l=en", link), `app-id=123, app-argument=${link}`);
  // A link that opens no drawing: the app alone.
  assert.equal(appBarOf(downloadUrl, null), "app-id=6820961883");
  // No App Store address, or one without a number: no bar.
  assert.equal(appBarOf(null, link), null);
  assert.equal(appBarOf("https://example.test/app", link), null);

  // The page as it comes names the app, with the same number: Safari reads
  // the bar as the page loads, before any module runs.
  const html = read(PAGE, "index.html");
  const meta = html.match(/<meta name="apple-itunes-app" content="([^"]*)" \/>/)?.[1];
  assert.equal(meta, appBarOf(downloadUrl, null));
  // bar.js comes right after it, and runs at once: not a module, not deferred.
  assert.match(html, /<meta name="apple-itunes-app"[^>]*\/>\s*<script src="bar\.js"><\/script>/);

  // What bar.js does, run here with a page and an address of its own.
  const source = read(PAGE, "bar.js");
  const run = (hash, content = meta) => {
    const tag = {
      content,
      getAttribute: () => tag.content,
      setAttribute: (_name, value) => {
        tag.content = value;
      },
    };
    const document = { querySelector: (q) => (q === 'meta[name="apple-itunes-app"]' ? tag : null) };
    const location = { hash, origin: "https://example.test", pathname: "/p/" };
    new Function("document", "location", source)(document, location);
    return tag.content;
  };
  assert.equal(run(`#${ID}`), appBarOf(downloadUrl, link));
  assert.equal(run(`#${ID.toUpperCase()}`), appBarOf(downloadUrl, link));
  // Anything that is not a drawing's id is left out of the bar.
  for (const hash of ["", "#", "#hello", `#${ID}x`, `#${ID}&next=https://example.test`]) {
    assert.equal(run(hash), meta, hash);
  }
  // The same shape of id as the page's own.
  assert.ok(source.includes(`/${ID_PATTERN.source}/i`), "bar.js and view.js agree on an id");
  assert.deepEqual(source.match(/https?:\/\/[^"'`\s)]+/g) ?? [], [], "bar.js names no address");

  const script = read(PAGE, "post.js");
  // The link is the page's own address, wherever the page is served.
  assert.match(script, /appBarOf\(downloadUrl, id === null \? null : `\$\{origin\}\$\{pathname\}#\$\{id\}`\)/);
  // Kept right after a change of the `#`, and for a link that opens nothing.
  assert.match(script, /const id = idFromHash\(window\.location\.hash\);\s*\/\/[^\n]*\n\s*putAppBar\(id\);/);
  // The bar hangs on the id alone, never on the API's answer (TASK-482 E2):
  // the same for a post for followers, a deleted one, an id not there, a
  // post shown. Only an address with no id names the app alone.
  assert.equal(script.match(/\bputAppBar\(/g)?.length, 2);
  const asking = script.match(/async function ask\([\s\S]*?\n\}/)?.[0];
  assert.ok(asking, "ask");
  assert.ok(!asking.includes("putAppBar") && !asking.includes("apple-itunes-app"));
});

test("the page asks the API once, sends nothing of who reads, and keeps nothing", () => {
  const script = read(PAGE, "post.js");
  assert.match(script, /cache: "no-store"/);
  assert.match(script, /referrerPolicy: "no-referrer"/);
  for (const kept of ["localStorage", "sessionStorage", "document.cookie", "indexedDB"]) {
    assert.ok(!script.includes(kept), kept);
  }
  // No photos, no comments: the page has nowhere to put them.
  const html = read(PAGE, "index.html");
  assert.ok(!/<img[^>]+data-/.test(html));
});

test("the server's copy (DEPLOY.md F.14) takes the page and what it loads", () => {
  const deploy = read(REPO, "docs", "DEPLOY.md");
  const line = deploy.match(/git archive origin\/main ((?:site\/\S+ ?)+)\|/);
  const copied = line ? line[1].trim().split(/\s+/) : [];
  // The page's own folder, the live page's (MapLibre, the map's colours) and
  // the download address: without one of them a link opens a broken page.
  for (const path of ["site/p", "site/live", "site/config.js", "site/styles.css"]) {
    assert.ok(copied.includes(path), `DEPLOY.md F.14 copies ${path}`);
  }
});

test("the page is its own block, and always has a heading (TASK-588 D1, D2)", () => {
  const html = read(PAGE, "index.html");
  // `.post` is a card of the home page: the whole page must not become one.
  assert.match(html, /<main id="main" class="live postpage">/);
  assert.match(html, /<a class="skip" href="#main" data-skip>Skip to the content<\/a>/);
  const script = read(PAGE, "post.js");
  assert.match(script, /title\.textContent = named \?\? who;/);
  assert.doesNotMatch(script, /title\.hidden = named/);
  assert.match(script, /\[data-skip\]"\)\.textContent = LIVE_TEXTS\[lang\]\.skip/);
  assert.doesNotMatch(read(PAGE, "post.css"), /post__by--title/);
});
