// Photographs each scene of apps/mobile/photos in each look (TASK-698).
// Serves the `expo export` folder to Expo Go as an update server does (no
// Metro: a GitHub Mac was lost with it beside the simulator), tells the app
// which scene to draw, and checks every photo. Ends in error if one is wrong.
//   node simulator_photos.mjs <device> <export folder> <config json> <photos folder>
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { freemem } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";

import { withoutStrip, wrongWith } from "./simulator_photos_png.mjs";

const [device, dist, configFile, out] = process.argv.slice(2);
const PORT = 8081;
const GO = "host.exp.Exponent";
const base = `http://127.0.0.1:${PORT}`;
const run = promisify(execFile);
/** Gives up after `seconds` even when the command cannot be stopped: a Mac
 * out of breath once kept one for 22 minutes. */
const simctl = (seconds, ...args) =>
  Promise.race([
    run("xcrun", ["simctl", ...args], { timeout: seconds * 1000, killSignal: "SIGKILL" }),
    sleep(seconds * 1000 + 2000, null, { ref: false }).then(() => {
      throw new Error("no answer");
    }),
  ]);
const say = (text) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${text}`);

async function memory() {
  const { stdout } = await run("sysctl", ["-n", "vm.swapusage", "vm.loadavg"], {
    timeout: 5000,
  }).catch(() => ({ stdout: "?" }));
  const swap = /used = (\S+)/.exec(stdout)?.[1];
  return `free ${Math.round(freemem() / 1e6)} MB, swap ${swap}, load ${stdout.split("{")[1]?.trim().split(" ")[0]}`;
}
async function heaviest() {
  const { stdout } = await run("ps", ["-Amo", "rss,comm"], { timeout: 10000 }).catch(() => ({
    stdout: "",
  }));
  for (const line of stdout.split("\n").slice(1, 13)) {
    const [, kb, name] = /^\s*(\d+) (.*)$/.exec(line) ?? [];
    if (kb) say(`  ${Math.round(kb / 1024)} MB ${path.basename(name)}`);
  }
}

// --- the server ---
const { bundle, assets } = JSON.parse(
  readFileSync(path.join(dist, "metadata.json"), "utf8"),
).fileMetadata.ios;
const expoClient = JSON.parse(readFileSync(configFile, "utf8"));
const TYPES = { png: "image/png", jpg: "image/jpeg", ttf: "font/ttf", json: "application/json" };
function entry(file, ext, contentType) {
  const bytes = readFileSync(path.join(dist, file));
  return {
    hash: createHash("sha256").update(bytes).digest("base64url"),
    key: createHash("md5").update(bytes).digest("hex"),
    fileExtension: `.${ext}`,
    contentType,
    url: `${base}/${file}`,
  };
}
const manifest = JSON.stringify({
  id: randomUUID(),
  createdAt: new Date().toISOString(),
  runtimeVersion: `exposdk:${expoClient.sdkVersion}`,
  launchAsset: entry(bundle, "bundle", "application/javascript"),
  assets: assets.map((a) => entry(a.path, a.ext, TYPES[a.ext] ?? "application/octet-stream")),
  metadata: {},
  extra: { expoClient, scopeKey: `@anonymous/${expoClient.slug}` },
});
const files = new Set([bundle, ...assets.map((a) => a.path)]);

/** What the app was asked, and what it said. */
const state = { wanted: null, scenes: null, shown: 0, broken: null };
const HEARD = {
  "/hello": (said) => (state.scenes = said.scenes),
  "/shown": (said) => (state.shown = said.n),
  "/broken": (said) => (state.broken = said),
};

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, base);
  const file = decodeURIComponent(pathname).slice(1);
  if (request.method === "POST" && HEARD[pathname]) {
    let body = "";
    for await (const part of request) body += part;
    HEARD[pathname](JSON.parse(body));
    response.end("{}");
  } else if (pathname === "/wanted") {
    response.end(JSON.stringify(state.wanted));
  } else if (pathname === "/") {
    response.writeHead(200, {
      "content-type": "application/expo+json",
      "expo-protocol-version": "0",
      "expo-sfv-version": "0",
      "cache-control": "private, max-age=0",
    });
    response.end(manifest);
  } else if (files.has(file)) {
    response.end(readFileSync(path.join(dist, file)));
  } else {
    response.writeHead(404).end();
  }
});
// Expo Go looks for a development server's sockets and, refused, asks three
// times a second: held open and silent, it asks once.
server.on("upgrade", (_, socket) => socket.on("error", () => {}));
await new Promise((ready) => server.listen(PORT, "127.0.0.1", ready));

// --- the photos ---
async function until(seconds, done) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(200)) {
    if (done()) return true;
  }
  return false;
}

/** This Mac is no use any more: the photos left are for another one. */
class Lost extends Error {}
const TRIES = 3;

async function open() {
  for (let i = 1; i <= TRIES; i++) {
    state.scenes = null;
    state.wanted = null;
    await simctl(30, "terminate", device, GO).catch(() => {});
    await simctl(60, "openurl", device, `exp://127.0.0.1:${PORT}`).catch(() => {});
    if (await until(60, () => state.scenes !== null)) return;
    say(`the app did not open (${i} of ${TRIES}), ${await memory()}`);
  }
  throw new Lost("the app does not open");
}

const LANGUAGES = ["en", "it", "de", "es", "fr"];
async function dress(look, folder) {
  rmSync(path.join(folder, "tone.json"), { force: true });
  rmSync(path.join(folder, "language.json"), { force: true });
  let size = "large"; // iOS's name for the ordinary size.
  for (const word of look.split("+")) {
    if (word === "light") {
      writeFileSync(path.join(folder, "tone.json"), '{"tone":"light","dark":0,"light":4}');
    } else if (LANGUAGES.includes(word)) {
      writeFileSync(path.join(folder, "language.json"), JSON.stringify({ language: word }));
    } else if (word === "large") {
      size = "accessibility-extra-large";
    } else if (word !== "dark") {
      throw new Error(`no such look: ${word}`);
    }
  }
  await simctl(60, "ui", device, "content_size", size);
}

let n = 0;
async function photograph(look, scene) {
  let wrong = "";
  let bytes = null;
  for (let i = 1; i <= 3; i++) {
    n = (n % 255) + 1;
    const asked = n;
    state.shown = 0;
    state.broken = null;
    state.wanted = { n: asked, scene };
    if (!(await until(90, () => state.shown === asked || state.broken))) {
      wrong = "the app did not answer";
    } else if (state.broken) {
      wrong = `the scene broke: ${state.broken.error}`;
    } else {
      const file = path.join(out, "last.png");
      rmSync(file, { force: true });
      try {
        await simctl(60, "io", device, "screenshot", file);
        bytes = readFileSync(file);
        wrong = wrongWith(bytes, asked);
      } catch {
        wrong = "no screenshot";
      }
      rmSync(file, { force: true });
      if (wrong === null) {
        writeFileSync(path.join(out, `${look}-${scene}.png`), withoutStrip(bytes));
        say(`${look} ${scene}, ${await memory()}`);
        return true;
      }
    }
    say(`${look} ${scene}: ${wrong} (${i} of 3), ${await memory()}`);
    if (wrong === "no screenshot" || wrong === "the app did not answer") await heaviest();
    if (i < 3) await open();
  }
  if (bytes) writeFileSync(path.join(out, `WRONG-${look}-${scene}.png`), bytes);
  return false;
}

mkdirSync(out, { recursive: true });
const { stdout } = await simctl(60, "get_app_container", device, GO, "data");
const folder = path.join(
  stdout.trim(),
  "Documents/ExponentExperienceData/@anonymous",
  expoClient.slug,
);
mkdirSync(folder, { recursive: true });
writeFileSync(path.join(folder, "tour-seen.json"), '{"seen":true}');

const failed = [];
let lost = false;
// A look is a name, for every scene, or { look, scenes } for some of them.
const items = JSON.parse(readFileSync("apps/mobile/photos/looks.json", "utf8"));
try {
  let all = null;
  for (const item of items) {
    const look = item.look ?? item;
    // Taken already, by the Mac before this one.
    const left = (names) =>
      names.filter((scene) => !existsSync(path.join(out, `${look}-${scene}.png`)));
    const known = item.scenes ?? all;
    if (known && left(known).length === 0) continue;
    await dress(look, folder);
    await open();
    all ??= [...state.scenes];
    for (const scene of left(item.scenes ?? all)) {
      if (!(await photograph(look, scene))) failed.push(`${look} ${scene}`);
    }
  }
} catch (error) {
  lost = true;
  say(`this Mac stops here: ${error.message}`);
  await heaviest();
}
if (failed.length) say(`WRONG: ${failed.join(", ")}`);
if (!failed.length && !lost) say("every photo is right");
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `left=${lost ? "yes" : "no"}\n`);
}
// The last Mac has nobody to leave the rest to.
process.exit(failed.length || (lost && process.env.LAST === "yes") ? 1 : 0);
