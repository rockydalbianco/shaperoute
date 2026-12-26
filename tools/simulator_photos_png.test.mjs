// node --test tools/simulator_photos_png.test.mjs
import assert from "node:assert/strict";
import test from "node:test";

import { PNG } from "pngjs";

import { withoutStrip, wrongWith } from "./simulator_photos_png.mjs";

/** A photo of the app as entry.tsx draws it, with the strip for `n`. */
function photo(n, { strip = true, button = false } = {}) {
  const png = new PNG({ width: 1206, height: 2622 });
  const fill = (x0, y0, x1, y1, [r, g, b]) => {
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) png.data.set([r, g, b, 255], (y * png.width + x) * 4);
  };
  fill(0, 0, 1206, 2622, [12, 11, 10]);
  if (strip) {
    const bits = Array.from({ length: 8 }, (_, i) => (((n >> (7 - i)) & 1) ? [255, 255, 255] : [0, 0, 0]));
    [[234, 51, 247], ...bits, [117, 251, 76]].forEach((c, i) =>
      fill(Math.round(241 + 72.36 * i), 2610, Math.round(241 + 72.36 * (i + 1)), 2622, c),
    );
  }
  if (button) fill(1010, 190, 1130, 310, [0, 122, 255]);
  return PNG.sync.write(png);
}

test("every number is read back, and only the one asked is right", () => {
  for (const n of [1, 2, 85, 170, 255]) {
    assert.equal(wrongWith(photo(n), n), null);
  }
  assert.match(wrongWith(photo(7), 8), /another scene/);
});

test("the phone's Home and the blue button are wrong", () => {
  assert.match(wrongWith(photo(3, { strip: false }), 3), /not on the screen/);
  assert.match(wrongWith(photo(3, { button: true }), 3), /blue button/);
});

test("the strip goes, the rest and the colour profile stay", () => {
  const before = photo(9);
  const profile = Buffer.concat([Buffer.from([0, 0, 0, 1]), Buffer.from("sRGB\0", "latin1"), Buffer.from([0xae, 0xce, 0x1c, 0xe9])]);
  const tagged = Buffer.concat([before.subarray(0, 33), profile, before.subarray(33)]);
  const after = withoutStrip(tagged);
  assert.ok(after.includes(profile));
  const png = PNG.sync.read(after);
  assert.equal(png.height, 2622);
  assert.deepEqual([...png.data.subarray((2616 * 1206 + 300) * 4).subarray(0, 3)], [12, 11, 10]);
  assert.match(wrongWith(after, 9), /not on the screen/);
});
