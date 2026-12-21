import { Asset } from "expo-asset";
import { File } from "expo-file-system";

import { t } from "../i18n";

/**
 * The animal that runs the route in a run's video (TASK-408, ADR-0339): a
 * low-poly 3D model drawn by three.js in the video's page, at the tip of the
 * line as it draws, turned along it. The models are Quaternius's «Ultimate
 * Animated Animals» (CC0), cut to their gallop and their rest by
 * `out/TASK-408/shrink.mjs`; the elephant is «Elephant Anim» from Sketchfab
 * (CC BY 4.0, credited in the Terms), given a gallop and a rest by MuW with
 * `out/TASK-408/elephant-tools/animate.py` (part B2). Each is a `.glb`
 * stored in a `.zip`: Metro bundles a zip as it is, and a glb not at all.
 */

/** The animals, in the order «Share your run» shows them. */
export const CHARACTERS = [
  "horse",
  "white_horse",
  "elephant",
  "stag",
  "deer",
  "fox",
  "wolf",
  "husky",
  "shiba",
  "cow",
  "bull",
  "donkey",
  "alpaca",
] as const;

export type Character = (typeof CHARACTERS)[number];

const FILES: Record<Character, number> = {
  horse: require("../../assets/characters/horse.zip"),
  white_horse: require("../../assets/characters/white_horse.zip"),
  elephant: require("../../assets/characters/elephant.zip"),
  stag: require("../../assets/characters/stag.zip"),
  deer: require("../../assets/characters/deer.zip"),
  fox: require("../../assets/characters/fox.zip"),
  wolf: require("../../assets/characters/wolf.zip"),
  husky: require("../../assets/characters/husky.zip"),
  shiba: require("../../assets/characters/shiba.zip"),
  cow: require("../../assets/characters/cow.zip"),
  bull: require("../../assets/characters/bull.zip"),
  donkey: require("../../assets/characters/donkey.zip"),
  alpaca: require("../../assets/characters/alpaca.zip"),
};

/** The emoji on the animal's tile. */
export function characterEmoji(character: Character): string {
  switch (character) {
    case "horse":
    case "white_horse":
      return "🐎";
    case "stag":
    case "deer":
      return "🦌";
    case "elephant":
      return "🐘";
    case "fox":
      return "🦊";
    case "wolf":
      return "🐺";
    case "husky":
      return "🐕";
    case "shiba":
      return "🐕";
    case "cow":
      return "🐄";
    case "bull":
      return "🐂";
    case "donkey":
      return "🫏";
    case "alpaca":
      return "🦙";
  }
}

/** The animal's name, in the app's language (texts of TASK-408, choice 10). */
export function characterName(character: Character): string {
  switch (character) {
    case "horse":
      return t("Horse");
    case "white_horse":
      return t("White horse");
    case "elephant":
      return t("Elephant");
    case "stag":
      return t("Stag");
    case "deer":
      return t("Deer");
    case "fox":
      return t("Fox");
    case "wolf":
      return t("Wolf");
    case "husky":
      return t("Husky");
    case "shiba":
      return t("Shiba Inu");
    case "cow":
      return t("Cow");
    case "bull":
      return t("Bull");
    case "donkey":
      return t("Donkey");
    case "alpaca":
      return t("Alpaca");
  }
}

/** A zip's local file header starts with these bytes ("PK\x03\x04"). */
const ZIP_LOCAL = 0x04034b50;
/** The fixed part of the header, before the file's name. */
const ZIP_HEADER = 30;

/**
 * The first file of a zip whose files are stored, not compressed, as the
 * app's models are (`zip -0`): its bytes, after the header and the name.
 * Throws on anything else, so a broken model leaves the video without the
 * animal rather than with a wrong one.
 */
export function storedFileOf(zip: Uint8Array): Uint8Array {
  if (zip.length < ZIP_HEADER) {
    throw new Error("not a zip");
  }
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  if (view.getUint32(0, true) !== ZIP_LOCAL) {
    throw new Error("not a zip");
  }
  const flags = view.getUint16(6, true);
  const method = view.getUint16(8, true);
  if (method !== 0 || (flags & 0x8) !== 0) {
    throw new Error("the model is not stored");
  }
  const size = view.getUint32(18, true);
  const start = ZIP_HEADER + view.getUint16(26, true) + view.getUint16(28, true);
  if (start + size > zip.length) {
    throw new Error("the zip is cut short");
  }
  return zip.subarray(start, start + size);
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
/** The 4096 pairs of characters, one for each 12 bits. */
const PAIRS = Array.from(
  { length: 4096 },
  (_, i) => ALPHABET[i >> 6] + ALPHABET[i & 63],
);
/** Characters kept in one piece before it joins the others. */
const PIECE = 8192;

/**
 * Bytes as base64, for the page: Hermes has no btoa for bytes. Two pairs
 * of characters for three bytes, from a table, in pieces joined once
 * (TASK-538: an animal's model is some hundred KB, a GIF's frames some MB;
 * in Node, 4 MB in half the time of four characters at a time).
 */
export function base64OfBytes(bytes: Uint8Array): string {
  const pieces: string[] = [];
  let piece = "";
  const whole = bytes.length - (bytes.length % 3);
  for (let i = 0; i < whole; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    piece += PAIRS[n >> 12] + PAIRS[n & 4095];
    if (piece.length >= PIECE) {
      pieces.push(piece);
      piece = "";
    }
  }
  if (bytes.length - whole === 1) {
    piece += `${PAIRS[bytes[whole] << 4]}==`;
  } else if (bytes.length - whole === 2) {
    const n = (bytes[whole] << 16) | (bytes[whole + 1] << 8);
    piece += `${PAIRS[n >> 12]}${ALPHABET[(n >> 6) & 63]}=`;
  }
  pieces.push(piece);
  return pieces.join("");
}

/** The models read so far, each once while the app is open (TASK-538):
 * the preview's page asks for one at each new style or animal. */
const models = new Map<Character, Promise<Uint8Array>>();

/** The animal's model, its `.glb` bytes, from the app's own file of it.
 * The same bytes each time; read again after a reading that failed. */
export function characterModel(character: Character): Promise<Uint8Array> {
  const kept = models.get(character);
  if (kept !== undefined) {
    return kept;
  }
  const reading = readModel(character);
  models.set(character, reading);
  reading.catch(() => models.delete(character));
  return reading;
}

async function readModel(character: Character): Promise<Uint8Array> {
  const asset = Asset.fromModule(FILES[character]);
  await asset.downloadAsync();
  if (asset.localUri === null) {
    throw new Error("the model's file is not on the phone");
  }
  return storedFileOf(await new File(asset.localUri).bytes());
}
