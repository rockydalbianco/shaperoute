/// <reference types="node" />

import { readFileSync } from "fs";
import { join } from "path";

/**
 * Every iOS permission text the app asks with is also in each
 * `locales/*.json` (TASK-590 A, TASK-591 A): without it iOS shows the
 * English text to every language. The texts come from `ios.infoPlist` and
 * from the plugins' `*Permission` options in `app.json`.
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

// The options for which each plugin writes its own English text
// («Allow $(PRODUCT_NAME) to …») when app.json gives none: each needs a
// text, or `false` to leave the key out (TASK-591). expo-location writes
// all four even though the app asks only «While Using».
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
  expect(keys).toContain("NSMotionUsageDescription");
  expect(Object.keys(locales).sort()).toEqual(["de", "en", "es", "fr", "it"]);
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

test("no plugin falls back to its own English permission text", () => {
  const unset: string[] = [];
  for (const [plugin, needed] of Object.entries(PLUGIN_DEFAULTS)) {
    const entry = plugins.map(pluginEntry).find(([name]) => name === plugin);
    expect(entry).toBeDefined();
    const options = entry?.[1] ?? {};
    for (const option of needed) {
      const value = options[option];
      if (value !== false && (typeof value !== "string" || value === "")) {
        unset.push(`${plugin}.${option}`);
      }
    }
  }
  expect(unset).toEqual([]);
});
