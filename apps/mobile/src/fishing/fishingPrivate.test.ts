/// <reference types="node" />

import { readdirSync, readFileSync } from "fs";
import { join } from "path";

// Where a catch was is private (TASK-693, the user's D5): nothing in this
// folder talks to the network or writes a log, and the point is only in the
// mark.

/** The folder's own code, without its tests. */
const SOURCES = readdirSync(__dirname)
  .filter((name) => /\.tsx?$/.test(name) && !/\.(test|testing)\.tsx?$/.test(name))
  .map((name) => ({ name, text: readFileSync(join(__dirname, name), "utf8") }));

/** All that the folder may import. Something new here is a choice: does it
 * send anything, or write it where others read? */
const IMPORTS = [
  "react",
  "react-native",
  "react-native-safe-area-context",
  "../account/currentOwner",
  "../haptics/haptics",
  "../i18n",
  "../storage/ownedKept",
  "../theme/tokens",
  "../ui/SheetGlass",
  "../ui/SheetModal",
  "../ui/Tap",
  "../watermarks/MarkButton",
  "../watermarks/marks",
  "../watermarks/marksStore",
];

test("the folder's code is read by these checks", () => {
  expect(SOURCES.map((source) => source.name)).toEqual(
    expect.arrayContaining([
      "CatchButton.tsx",
      "FirstCatchSheet.tsx",
      "catchStore.ts",
      "catches.ts",
      "fish.ts",
      "fishingOn.ts",
    ]),
  );
});

test.each(SOURCES)("$name writes no log", ({ text }) => {
  expect(text).not.toMatch(/\bconsole\b|\blogger\b|\bthrow\b/);
});

/** A picture of the app: the only thing a file may `require`. */
const PICTURE = /\brequire\("\.\.\/\.\.\/assets\/ui\/[a-z/-]+\.png"\)/g;

test.each(SOURCES)("$name sends nothing anywhere", ({ text: code }) => {
  const text = code.replace(PICTURE, "");
  expect(text).not.toMatch(
    /\bfetch\b|XMLHttpRequest|WebSocket|sendBeacon|EventSource|\brequire\b|\bimport\s*\(/,
  );
  // What of React Native gives something to other apps.
  expect(text).not.toMatch(/\bShare\b|\bLinking\b|\bClipboard\b|\bNativeModules\b/);
  const imports = [...text.matchAll(/(?:from|import)\s+"([^"]+)"/g)].map(
    (match) => match[1],
  );
  for (const from of imports) {
    if (!from.startsWith("./")) {
      expect(IMPORTS).toContain(from);
    }
  }
});
