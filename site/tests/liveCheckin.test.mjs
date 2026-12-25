/**
 * The live page opened from a safety check-in's warning (TASK-597 part B,
 * ADR-0463): the link `#c.<token>`, what GET /live/checkin changes, and the
 * lines above the live. `cd site && npm test`.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { fill, LANGUAGES, TEXTS } from "../live/texts.js";
import {
  alertLinesOf,
  ALERT_PREFIX,
  API,
  applyCheckin,
  applyView,
  emptyState,
  kindOf,
  linkFromHash,
  nextDelayMs,
  numbersOf,
  statusOf,
  tokenFromHash,
  VIEW_EVERY_MS,
  viewUrl,
} from "../live/view.js";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...parts) => readFileSync(join(...parts), "utf8");
const FIXTURE = JSON.parse(
  read(SITE, "..", "packages", "shared-types", "fixtures", "safety-live-view.json"),
);
const TOKEN = "AbCdEfGhIjKlMnOpQrStUv";
const NOW = Date.parse(FIXTURE.alert.alerted_at);
const warned = applyCheckin(emptyState(), FIXTURE, NOW);
const answer = (live, alert) => ({
  live: { ...FIXTURE.live, ...live },
  alert: alert === null ? null : { ...FIXTURE.alert, ...alert },
});
/** What the server gives once there is no position to show. */
const bare = (status, more = {}) => ({ status, points: [], last_seq: 0, more: false, ...more });

test("the link of a warning and the one of a live are never taken for each other", () => {
  assert.equal(ALERT_PREFIX, "c.");
  assert.deepEqual(linkFromHash(`#c.${TOKEN}`), { token: TOKEN, alert: true });
  assert.deepEqual(linkFromHash(`#${TOKEN}`), { token: TOKEN, alert: false });
  for (const wrong of ["", "#", "#c.", `#c.${TOKEN}x`, `#d.${TOKEN}`, `#c.c.${TOKEN}`]) {
    assert.equal(linkFromHash(wrong), null, wrong);
  }
  assert.equal(tokenFromHash(`#c.${TOKEN}`), null);
  assert.equal(viewUrl(API, TOKEN, 3, true), `https://api.getmuw.app/live/checkin?t=${TOKEN}&after=3`);
  assert.equal(viewUrl(API, TOKEN, 3), `https://api.getmuw.app/live?t=${TOKEN}&after=3`);
});

test("the page shows the live and why the contacts were warned", () => {
  assert.equal(warned.points.length, FIXTURE.live.points.length);
  assert.equal(kindOf(warned), "map");
  assert.equal(nextDelayMs(FIXTURE.live), VIEW_EVERY_MS);
  assert.deepEqual(alertLinesOf(warned), [
    { key: "alertLate", name: "luca", time: Date.parse(FIXTURE.alert.back_by) },
    { key: "alertTodo", name: "luca", time: null },
  ]);
  const since = "2026-11-09T08:05:00Z";
  const still = applyCheckin(warned, answer({}, { reason: "still", still_since: since }), NOW);
  assert.deepEqual(alertLinesOf(still)[0], { key: "alertStill", name: "luca", time: Date.parse(since) });
  // The next answer adds its points: nothing of the live is lost.
  assert.equal(still.points.length, 2 * FIXTURE.live.points.length);
});

test("«I'm OK» and «I've arrived» take the position away and say so", () => {
  const at = "2026-11-09T08:50:00Z";
  for (const [okBy, key] of [["ok", "alertOk"], ["arrived", "alertArrived"], [undefined, "alertOk"]]) {
    const body = { live: bare("stopped"), alert: { ...FIXTURE.alert, ok_at: at, ok_by: okBy } };
    const state = applyCheckin(warned, body, NOW);
    assert.deepEqual(alertLinesOf(state), [{ key, name: "luca", time: Date.parse(at) }]);
    assert.deepEqual(state.points, []);
    // Not «Sharing stopped» under it, and no more requests.
    assert.deepEqual(statusOf(state, NOW), { badge: null, line: null });
    assert.equal(nextDelayMs(body.live), null);
  }
});

test("a finished activity: when, no warning any more and no position kept", () => {
  const at = "2026-11-09T08:40:00Z";
  const body = { live: bare("finished", { finished_at: at }), alert: FIXTURE.alert };
  const state = applyCheckin(warned, body, NOW);
  assert.deepEqual(alertLinesOf(state), []);
  assert.deepEqual(state.points, []);
  assert.deepEqual(statusOf(state, NOW).line, { key: "finishedAt", time: Date.parse(at) });
  // No «0.00 km» for numbers the server no longer gives.
  assert.deepEqual(numbersOf(state, NOW, { lang: "en", units: "km" }), []);
});

test("a live's own link has no warning, at the start, live and finished", () => {
  assert.deepEqual(alertLinesOf(emptyState()), []);
  for (const status of ["live", "paused", "finished", "stopped", "expired"]) {
    const state = applyView(emptyState(), { ...FIXTURE.live, status }, NOW);
    assert.equal(state.alert, null, status);
    assert.deepEqual(alertLinesOf(state), [], status);
  }
  const finished = applyView(emptyState(), { ...FIXTURE.live, status: "finished" }, NOW);
  assert.equal(kindOf(finished), "map");
});

test("a link closed, too old or never made says only that it expired", () => {
  const state = applyCheckin(warned, { live: bare("expired"), alert: null }, NOW);
  assert.deepEqual(alertLinesOf(state), []);
  assert.deepEqual(state.points, []);
  assert.equal(statusOf(state, NOW).line.key, "expired");
  // An answer that is not one changes nothing.
  for (const body of [null, {}, { live: null }]) {
    assert.equal(applyCheckin(warned, body, NOW), warned);
  }
});

test("the lines name the person and the time in every language", () => {
  for (const language of LANGUAGES) {
    const words = TEXTS[language];
    for (const key of ["alertLate", "alertStill", "alertOk", "alertArrived"]) {
      const line = fill(words[key], { name: "Ada", time: "18:30" });
      assert.ok(line.includes("Ada") && line.includes("18:30"), `${language}.${key}`);
      assert.doesNotMatch(line, /[{}]/, `${language}.${key}`);
    }
    assert.match(words.alertTodo, /\{name\}/, language);
    assert.doesNotMatch(words.alertTodo, /\{time\}/, language);
  }
});

test("the page has the place of the lines, and writes names as text", () => {
  assert.match(read(SITE, "live", "index.html"), /<div class="live__alert" data-alert aria-live="polite" hidden><\/div>/);
  assert.doesNotMatch(read(SITE, "live", "live.js"), /innerHTML|insertAdjacentHTML/);
});
