/// <reference types="node" />

import { readFileSync } from "fs";
import { join } from "path";

/**
 * Every iOS permission text the app asks with is also in each
 * `locales/*.json` (TASK-590 A, TASK-591 A): without it iOS shows the
 * English text to every language. The keys come from `ios.infoPlist` and
 * from the plugins in `app.json`, including those a plugin writes with its
 * own English text when app.json gives none.
 *
 * The texts the phone shows are those of `locales/*.json`, English
 * included: every language, and iOS's fallback to English, has its own
 * `InfoPlist.strings`, so the base Info.plist text from app.json is never
 * shown. TASK-591 changed the texts there only, so that neither the iPhone
 * nor the Android fingerprint (which both read app.json) moves.
 */

const APP = join(__dirname, "..", "..");

// The Info.plist key each plugin option writes.
const PLUGIN_KEYS: Readonly<Record<string, string>> = {
  locationWhenInUsePermission: "NSLocationWhenInUseUsageDescription",
  locationAlwaysAndWhenInUsePermission: "NSLocationAlwaysAndWhenInUseUsageDescription",
  locationAlwaysPermission: "NSLocationAlwaysUsageDescription",
  motionUsagePermission: "NSMotionUsageDescription",
  microphonePermission: "NSMicrophoneUsageDescription",
  photosPermission: "NSPhotoLibraryUsageDescription",
  cameraPermission: "NSCameraUsageDescription",
  contactsPermission: "NSContactsUsageDescription",
};

// The options for which each plugin writes its key with its own English
// text («Allow $(PRODUCT_NAME) to …») when app.json gives none; `false`
// leaves the key out. expo-location writes all four even though the app
// asks only «While Using» (TASK-591).
const PLUGIN_DEFAULTS: Readonly<Record<string, readonly string[]>> = {
  "expo-location": [
    "locationWhenInUsePermission",
    "locationAlwaysAndWhenInUsePermission",
    "locationAlwaysPermission",
    "motionUsagePermission",
  ],
  "expo-audio": ["microphonePermission"],
  "expo-image-picker": ["photosPermission", "cameraPermission", "microphonePermission"],
  "expo-contacts": ["contactsPermission"],
};

type Json = { [key: string]: unknown };

function read(path: string): Json {
  return JSON.parse(readFileSync(join(APP, path), "utf8")) as Json;
}

const expo = read("app.json").expo as Json;
const ios = expo.ios as Json;
const infoPlist = (ios.infoPlist ?? {}) as Json;
const locales = (expo.locales ?? {}) as Record<string, string>;
const plugins = expo.plugins as unknown[];

/** The plugin's name, and its options when app.json gives some. */
function pluginEntry(plugin: unknown): [string, Json | undefined] {
  if (typeof plugin === "string") {
    return [plugin, undefined];
  }
  const [name, options] = plugin as [string, unknown];
  return [
    name,
    typeof options === "object" && options !== null ? (options as Json) : undefined,
  ];
}

/** The permission keys the app's Info.plist gets, with an English text. */
function permissionKeys(): string[] {
  const keys = Object.keys(infoPlist).filter((key) => key.endsWith("UsageDescription"));
  for (const plugin of plugins) {
    const [name, options] = pluginEntry(plugin);
    for (const option of PLUGIN_DEFAULTS[name] ?? []) {
      if (options?.[option] !== false) {
        keys.push(PLUGIN_KEYS[option]);
      }
    }
    for (const [option, text] of Object.entries(options ?? {})) {
      if (!option.endsWith("Permission") || typeof text !== "string") {
        continue;
      }
      const key = PLUGIN_KEYS[option];
      if (key === undefined) {
        throw new Error(`${name}: add «${option}» to PLUGIN_KEYS`);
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

test("the keys the plugins write with their own text are counted", () => {
  const names = plugins.map((plugin) => pluginEntry(plugin)[0]);
  expect(Object.keys(PLUGIN_DEFAULTS).filter((name) => !names.includes(name))).toEqual(
    [],
  );
  expect(keys).toEqual(
    expect.arrayContaining([
      "NSLocationAlwaysAndWhenInUseUsageDescription",
      "NSLocationAlwaysUsageDescription",
      "NSMotionUsageDescription",
    ]),
  );
});

test.each(Object.keys(locales))(
  "locales/%s.json has every permission text",
  (language) => {
    const texts = (read(locales[language]).ios ?? {}) as Json;
    const missing = keys.filter(
      (key) => typeof texts[key] !== "string" || texts[key] === "",
    );
    expect(missing).toEqual([]);
  },
);
