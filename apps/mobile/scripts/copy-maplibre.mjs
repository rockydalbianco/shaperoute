// TASK-557 part F (ADR-0439): MapLibre GL JS inside the app, not from unpkg.
//
// Writes vendor/mapLibreSource.ts: the library's script and style, as two
// strings the map pages put inline, with the library's licence on top. The
// version and the SRI hashes are the ones in src/map/mapPage.ts; the files
// are refused unless their sha384 matches them, so the app ships the very
// bytes the pages used to load from unpkg. No package in package.json.
// Outside src/: the tests that read the app's own code (sizes, colours,
// texts written by hand) must not read a library that is not ours.
//
// Run from apps/mobile, when MAPLIBRE_VERSION and its hashes change:
//
//   node scripts/copy-maplibre.mjs
//
// It fetches the files from unpkg; `--from <dir>` reads maplibre-gl.js,
// maplibre-gl.css and LICENSE.txt from a folder instead (an unpacked npm
// tarball's `package/dist` and `package/`, say). A second run with the same
// version writes the same file.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import prettier from "prettier";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const mapPage = readFileSync(join(root, "src/map/mapPage.ts"), "utf8");

function constant(name) {
  const found = mapPage.match(new RegExp(`${name}\\s*=\\s*"([^"]+)"`));
  if (found === null) {
    throw new Error(`${name} not found in src/map/mapPage.ts`);
  }
  return found[1];
}

const version = constant("MAPLIBRE_VERSION");
const jsSri = constant("MAPLIBRE_JS_SRI");
const cssSri = constant("MAPLIBRE_CSS_SRI");

const fromAt = process.argv.indexOf("--from");
const from = fromAt === -1 ? null : process.argv[fromAt + 1];

async function read(path) {
  if (from !== null) {
    return readFileSync(join(from, path.split("/").pop()), "utf8");
  }
  const url = `https://unpkg.com/maplibre-gl@${version}/${path}`;
  const answer = await fetch(url);
  if (!answer.ok) {
    throw new Error(`${url}: ${answer.status}`);
  }
  return answer.text();
}

function sri(text) {
  return `sha384-${createHash("sha384").update(text, "utf8").digest("base64")}`;
}

const js = await read("dist/maplibre-gl.js");
const css = await read("dist/maplibre-gl.css");
const licence = await read("LICENSE.txt");
if (sri(js) !== jsSri || sri(css) !== cssSri) {
  console.error(
    `The files of maplibre-gl ${version} do not match the hashes in mapPage.ts.`,
  );
  process.exit(1);
}
// Inline in a page, a closing tag inside would end the script or the style.
if (/<\/script/i.test(js) || /<\/style/i.test(css)) {
  console.error("A closing tag inside the library: it cannot go inline.");
  process.exit(1);
}

const comment = licence
  .trim()
  .split("\n")
  .map((line) => ` * ${line}`.trimEnd())
  .join("\n")
  .replace(/\*\//g, "* /");

const source = `// Written by scripts/copy-maplibre.mjs (TASK-557 part F, ADR-0439): do not
// edit. MapLibre GL JS ${version}, its script and its style, as the map pages
// put them inline; their sha384 is checked against MAPLIBRE_JS_SRI and
// MAPLIBRE_CSS_SRI in mapPage.ts, here and by mapLibreSource.test.ts.
/*
${comment}
 */

/** maplibre-gl.js ${version}. */
export const MAPLIBRE_JS: string = ${JSON.stringify(js)};

/** maplibre-gl.css ${version}. */
export const MAPLIBRE_CSS: string = ${JSON.stringify(css)};
`;
// Written as the repository's Prettier writes it, so the format check
// passes on the file as it comes out.
const target = join(root, "vendor/mapLibreSource.ts");
const options = (await prettier.resolveConfig(target)) ?? {};
writeFileSync(target, await prettier.format(source, { ...options, filepath: target }));
console.log(
  `vendor/mapLibreSource.ts: maplibre-gl ${version}, ${js.length + css.length} characters.`,
);
