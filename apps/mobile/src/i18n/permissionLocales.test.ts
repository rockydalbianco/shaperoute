/// <reference types="node" />

import { readFileSync } from "fs";
import { join } from "path";

/**
 * Every iOS permission text the app asks with is also in each
 * `locales/*.json` (TASK-590 A): without it iOS shows the English text to
 * every language. The texts come from `ios.infoPlist` and from the plugins'
 * `*Permission` options in `app.json`.
 */

const APP = join(__dirname, "..", "..");

// The Info.plist key each plugin option writes.
const PLUGIN_KEYS: Readonly<Record<string, string>> = {
  locationWhenInUsePermission: "NSLocationWhenInUseUsageDescription",
  microphonePermission: "NSMicrophoneUsageDescription",
  photosPermission: "NSPhotoLibraryUsageDescription",
  cameraPermission: "NSCameraUsageDescription",
  contactsPermission: "NSContactsUsageDescription",
};

// Still only in English: their texts wait for the user's yes and a native
// build (TASK-591), which empties this list.
const NOT_YET = new Set([
  "NSCameraUsageDescription",
  "NSPhotoLibraryUsageDescription",
  "NSContactsUsageDescription",
]);

type Json = { [key: string]: unknown };

function read(path: string): Json {
  return JSON.parse(readFileSync(join(APP, path), "utf8")) as Json;
}

const expo = read("app.json").expo as Json;
const ios = expo.ios as Json;
const infoPlist = (ios.infoPlist ?? {}) as Json;
const locales = (expo.locales ?? {}) as Record<string, string>;

/** The permission keys the app's Info.plist gets, with an English text. */
function permissionKeys(): string[] {
  const keys = Object.keys(infoPlist).filter((key) => key.endsWith("UsageDescription"));
  for (const plugin of expo.plugins as unknown[]) {
    if (!Array.isArray(plugin) || typeof plugin[1] !== "object" || plugin[1] === null) {
      continue;
    }
    for (const [option, text] of Object.entries(plugin[1] as Json)) {
      if (!option.endsWith("Permission") || typeof text !== "string") {
        continue;
      }
      const key = PLUGIN_KEYS[option];
      if (key === undefined) {
        throw new Error(`${String(plugin[0])}: add «${option}» to PLUGIN_KEYS`);
      }
      keys.push(key);
    }
  }
  return [...new Set(keys)].sort();
}

const keys = permissionKeys();

test("the permission texts are found", () => {
  expect(keys).toContain("NSLocationWhenInUseUsageDescription");
  expect(keys).toContain("NSCameraUsageDescription");
  expect(Object.keys(locales).sort()).toEqual(["de", "en", "es", "fr", "it"]);
});

test.each(Object.keys(locales))(
  "locales/%s.json has every permission text",
  (language) => {
    const texts = (read(locales[language]).ios ?? {}) as Json;
    const missing = keys.filter(
      (key) =>
        !NOT_YET.has(key) && (typeof texts[key] !== "string" || texts[key] === ""),
    );
    expect(missing).toEqual([]);
  },
);

test("a text in the waiting list is not in any language yet", () => {
  // When TASK-591 adds one, it leaves the list.
  for (const language of Object.keys(locales)) {
    const texts = (read(locales[language]).ios ?? {}) as Json;
    expect([...NOT_YET].filter((key) => key in texts)).toEqual([]);
  }
  expect([...NOT_YET].filter((key) => !keys.includes(key))).toEqual([]);
});
