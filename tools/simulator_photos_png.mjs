// Whether a screenshot shows the scene that was asked for (TASK-698).
import { PNG } from "pngjs";

/** The strip of apps/mobile/photos/entry.tsx: 4 points, 3 pixels each. */
const STRIP_PX = 12;
const KEPT = new Set(["iCCP", "cICP", "sRGB", "gAMA", "cHRM", "pHYs", "eXIf"]);

const at = (png, x, y) => {
  const i = (y * png.width + x) * 4;
  return [png.data[i], png.data[i + 1], png.data[i + 2]];
};

/** The number in the strip, or null: the app is not what the photo shows. */
export function numberIn(png) {
  const y = png.height - STRIP_PX / 2;
  const cell = (i) => at(png, Math.round(png.width * (0.2 + (0.6 * (i + 0.5)) / 10)), y);
  const [r, g, b] = cell(0);
  const [r2, g2, b2] = cell(9);
  // Wide limits: a Display P3 screenshot writes these colours differently.
  if (!(r > 180 && g < 110 && b > 180 && g2 > 180 && r2 < 160 && b2 < 160)) {
    return null;
  }
  let n = 0;
  for (let i = 1; i <= 8; i++) {
    n = n * 2 + (cell(i)[0] > 128 ? 1 : 0);
  }
  return n;
}

/** Expo Go's round blue button, where it stands: at the top right. */
export function blueButton(png) {
  let blue = 0;
  for (let y = Math.round(png.height * 0.05); y < png.height * 0.15; y++) {
    for (let x = Math.round(png.width * 0.75); x < png.width; x++) {
      const [r, g, b] = at(png, x, y);
      if (r < 80 && g > 90 && g < 170 && b > 220) blue++;
    }
  }
  return blue > png.width * png.height * 0.001;
}

/** What is wrong with the photo; null when it is the scene `n`. */
export function wrongWith(bytes, n) {
  const png = PNG.sync.read(bytes);
  const found = numberIn(png);
  if (found === null) return "the app is not on the screen";
  if (found !== n) return `another scene is on the screen (${found}, not ${n})`;
  return blueButton(png) ? "Expo Go's blue button is on the photo" : null;
}

function chunks(bytes) {
  const all = [];
  for (let i = 8; i < bytes.length; ) {
    const size = bytes.readUInt32BE(i) + 12;
    all.push({ type: bytes.toString("latin1", i + 4, i + 8), raw: bytes.subarray(i, i + size) });
    i += size;
  }
  return all;
}

/** The photo without the strip, painted as the row above it; its colour
 * profile stays, or the colours would change. */
export function withoutStrip(bytes) {
  const png = PNG.sync.read(bytes);
  const row = png.width * 4;
  const above = (png.height - STRIP_PX - 2) * row;
  for (let y = png.height - STRIP_PX - 1; y < png.height; y++) {
    png.data.copy(png.data, y * row, above, above + row);
  }
  const [header, ...rest] = chunks(PNG.sync.write(png));
  const profile = chunks(bytes).filter((c) => KEPT.has(c.type));
  return Buffer.concat([
    bytes.subarray(0, 8),
    header.raw,
    ...profile.map((c) => c.raw),
    ...rest.filter((c) => !KEPT.has(c.type)).map((c) => c.raw),
  ]);
}
