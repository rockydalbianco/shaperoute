/**
 * What ties the site to the app (TASK-588 D): the distances the home page
 * promises are the ones the app offers, and no page still speaks of the
 * contests the app no longer runs (TASK-578). The app's files are read as
 * text, so the test needs Node only.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, extname, join, relative, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { sports } from "../content.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = join(SITE, "..");

/** A file of the app, as text. */
function appFile(path) {
  return readFileSync(join(REPO, path), "utf8");
}

/** A sport's `distanceM: [lowest, highest]` in shared-types, in km. */
function sharedRangeKm(file) {
  const text = appFile(`packages/shared-types/src/sports/${file}`);
  const found = text.match(/distanceM:\s*\[\s*([\d_]+)\s*,\s*([\d_]+)\s*\]/);
  assert.ok(found, `${file} has no distanceM`);
  return [found[1], found[2]].map((m) => Number(m.replaceAll("_", "")) / 1000);
}

/** The longest run the app offers, from `MAX_APP_DISTANCE_KM`. */
function runMaxKm() {
  const text = appFile("apps/mobile/src/sports/running.ts");
  const found = text.match(/export const MAX_APP_DISTANCE_KM\s*=\s*([\d.]+)\s*;/);
  assert.ok(found, "running.ts has no MAX_APP_DISTANCE_KM");
  return Number(found[1]);
}

/**
 * What each sport on the page may say of its distance, from the app. A sport
 * added to `content.js` needs its line here: the test fails until it has one.
 */
const PROMISES = {
  run: () => ({ upTo: runMaxKm() }),
  bike: () => {
    const [from, to] = sharedRangeKm("cycling.ts");
    return { from, to };
  },
  paddle: () => {
    const [from, to] = sharedRangeKm("paddling.ts");
    return { from, to };
  },
};

/** Every «Up to N km», «From A to B km» and «A to B km» in a text. */
function distances(text) {
  const said = [];
  const pattern =
    /\b(?:(up to) (\d+(?:\.\d+)?)|(?:from )?(\d+(?:\.\d+)?) to (\d+(?:\.\d+)?)) km\b/gi;
  for (const found of text.matchAll(pattern)) {
    said.push(
      found[1] ? { upTo: Number(found[2]) } : { from: Number(found[3]), to: Number(found[4]) },
    );
  }
  return said;
}

/** All the words the page shows for one sport. */
function sportText(sport) {
  return [...sport.facts, ...sport.steps.flatMap((step) => [step.title, step.text])].join("\n");
}

test("every sport on the page knows where its distances come from", () => {
  for (const sport of sports) {
    assert.ok(sport.id in PROMISES, `${sport.id}: no app source for its distances here`);
  }
});

test("the distances on the page are the ones the app offers", () => {
  for (const sport of sports) {
    const expected = PROMISES[sport.id]();
    const said = distances(sportText(sport));
    assert.ok(said.length > 0, `${sport.id}: the page names no distance`);
    for (const distance of said) {
      assert.deepEqual(distance, expected, `${sport.id}: the page and the app disagree`);
    }
  }
});

test("the distance reader finds the forms the page uses", () => {
  assert.deepEqual(distances("Up to 21 km, from anywhere"), [{ upTo: 21 }]);
  assert.deepEqual(distances("From 10 to 30 km, on paths"), [{ from: 10, to: 30 }]);
  assert.deepEqual(distances("1 to 5 km"), [{ from: 1, to: 5 }]);
  assert.deepEqual(distances("Speed in km/h or mph"), []);
});

/** «Contest» in the five languages of the site. */
const CONTEST = /contest|concors|wettbewerb|concours|concurso/i;

/** The text files the site serves or makes its pages from. */
function siteTexts(folder = SITE) {
  const files = [];
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    const top = relative(SITE, path).split(sep)[0];
    if (entry.isDirectory()) {
      if (top === "tests" || entry.name === "node_modules") continue;
      files.push(...siteTexts(path));
      continue;
    }
    // In tools/ only the sources of the pages' words: the rest is code.
    if (top === "tools" && !entry.name.endsWith("_text.mjs")) continue;
    if ([".png", ".ico", ".jpg", ".webp"].includes(extname(entry.name))) continue;
    files.push(path);
  }
  return files;
}

test("no page of the site speaks of contests", () => {
  const files = siteTexts();
  assert.ok(files.some((file) => file.endsWith(join("privacy", "index.html"))));
  assert.ok(files.some((file) => file.endsWith("support_text.mjs")));
  for (const file of files) {
    const found = readFileSync(file, "utf8").match(CONTEST);
    assert.equal(found, null, `${relative(SITE, file)} says «${found?.[0]}»`);
  }
});
