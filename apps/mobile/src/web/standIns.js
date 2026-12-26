/**
 * The packages only a phone has, and the file the web app gets for each
 * (TASK-594, ADR-0460, part A2b).
 *
 * `metro.config.js` gives this map to `webResolver.js`: in the browser an
 * import of one of these names is answered with the file beside it, and
 * no file of the app changes. For iOS and Android the map is never looked
 * at (`webResolver.test.ts`).
 *
 * A name is matched whole, as the app writes it: a path inside a package
 * (`expo-file-system/legacy`) is a name of its own and needs its own line
 * (point C4 of the review; `standIns.test.ts` keeps it so).
 *
 * The list grows with each screen brought to the browser: a package is
 * added when the web app is compiled with a screen that imports it. It is
 * CommonJS because Metro's configuration is.
 */

/* global __dirname */

const path = require("path");

const shim = (name) => path.join(__dirname, "shims", name);

/** @type {Readonly<Record<string, string>>} */
const standIns = Object.freeze({
  "expo-file-system": shim("expo-file-system.ts"),
  "expo-file-system/legacy": shim("expo-file-system-legacy.ts"),
  "expo-secure-store": shim("expo-secure-store.ts"),
  "react-native-webview": shim("react-native-webview.tsx"),
});

module.exports = { standIns };
