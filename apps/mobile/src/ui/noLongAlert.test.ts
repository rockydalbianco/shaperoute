/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";

import { ANDROID_ALERT_MOST } from "./askChoices";

/**
 * No question loses its last choices on Android (TASK-720). The system's
 * alert shows three buttons there and React Native drops the rest without
 * a word: «Stop sharing» was one of them. This test reads the app's code:
 * an `Alert.alert` is given its buttons as a written list of at most three;
 * a longer one, or one made on the way (`...`, `map`, a name), is asked
 * with `askChoices`, which shows every choice.
 */

const APP = join(__dirname, "..", "..");
const SKIPPED = new Set(["node_modules", "ios", "android", ".expo", "__mocks__"]);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    if (SKIPPED.has(name)) {
      return [];
    }
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** What stands between the bracket at `open` and its match, cut at the
 * commas of its own level: the arguments of a call, the items of a list. */
export function partsOf(code: string, open: number): string[] {
  const parts: string[] = [];
  let part = "";
  let depth = 0;
  let quote: string | null = null;
  for (let at = open; at < code.length; at += 1) {
    const char = code[at];
    if (quote !== null) {
      part += char;
      if (char === "\\") {
        at += 1;
        part += code[at] ?? "";
      } else if (char === quote) {
        quote = null;
      }
    } else if (char === '"' || char === "'" || char === "`") {
      quote = char;
      part += char;
    } else if ("([{".includes(char)) {
      depth += 1;
      if (depth > 1) {
        part += char;
      }
    } else if (")]}".includes(char)) {
      depth -= 1;
      if (depth === 0) {
        parts.push(part.trim());
        return parts.filter((one) => one !== "");
      }
      part += char;
    } else if (char === "," && depth === 1) {
      parts.push(part.trim());
      part = "";
    } else {
      part += char;
    }
  }
  return parts.filter((one) => one !== "");
}

/** Why each `Alert.alert` of `code` may lose a button on Android: its line
 * and the reason. Empty when none may. */
export function longAlerts(code: string): string[] {
  const found: string[] = [];
  for (const call of code.matchAll(/\bAlert\s*\.\s*alert\s*\(/g)) {
    const open = call.index + call[0].length - 1;
    const buttons = partsOf(code, open)[2];
    if (buttons === undefined) {
      continue;
    }
    const line = code.slice(0, call.index).split("\n").length;
    if (!buttons.startsWith("[")) {
      found.push(`line ${line}: buttons not written as a list`);
      continue;
    }
    const items = partsOf(buttons, 0);
    if (items.some((item) => item.startsWith("..."))) {
      found.push(`line ${line}: buttons made on the way (...)`);
    } else if (items.length > ANDROID_ALERT_MOST) {
      found.push(`line ${line}: ${items.length} buttons`);
    }
  }
  return found;
}

/**
 * Lists made on the way that are known to stay within three: the file and
 * why. Nothing else goes here: a list that can be longer is asked with
 * `askChoices`.
 */
const WITHIN_THREE: Readonly<Record<string, string>> = {
  // «With a route», «Without a route» only for some groups, «Not now».
  "src/groups/GroupOutings.tsx": "line 140: buttons made on the way (...)",
};

test("the reader counts the buttons of an alert", () => {
  expect(longAlerts('Alert.alert("a");')).toEqual([]);
  expect(longAlerts('Alert.alert("a", "b");')).toEqual([]);
  expect(
    longAlerts('Alert.alert(t("a, b"), undefined, [{ text: "1" }, { text: "2, (" }]);'),
  ).toEqual([]);
  expect(
    longAlerts(
      'Alert.alert("a", undefined, [{ text: "1" }, { text: "2" }, { text: "3" }]);',
    ),
  ).toEqual([]);
  expect(
    longAlerts(
      '\nAlert.alert("a", undefined, [\n{ text: "1" },\n{ text: "2" },\n{ text: "3" },\n{ text: "4" },\n]);',
    ),
  ).toEqual(["line 2: 4 buttons"]);
  expect(
    longAlerts(
      'Alert.alert("a", undefined, [...reasons.map(one), { text: "Cancel" }]);',
    ),
  ).toEqual(["line 1: buttons made on the way (...)"]);
  expect(longAlerts('Alert.alert("a", undefined, reasons.map(one));')).toEqual([
    "line 1: buttons not written as a list",
  ]);
  expect(longAlerts('Alert.alert("a", undefined, buttons);')).toEqual([
    "line 1: buttons not written as a list",
  ]);
  // A fourth argument is not a button.
  expect(
    longAlerts('Alert.alert("a", undefined, [{ text: "1" }], { cancelable: true });'),
  ).toEqual([]);
});

test("no alert of the app can have more buttons than Android shows", () => {
  const files = sourceFiles(APP);
  expect(files.length).toBeGreaterThan(500);
  const long: Record<string, string> = {};
  let alerts = 0;
  for (const path of files) {
    // `askChoices` itself hands its list to the alert, once it knows that
    // the alert shows all of it.
    if (path.endsWith(join("ui", "askChoices.ts"))) {
      continue;
    }
    const code = readFileSync(path, "utf8");
    alerts += [...code.matchAll(/\bAlert\s*\.\s*alert\s*\(/g)].length;
    const name = relative(APP, path).split(sep).join("/");
    for (const why of longAlerts(code)) {
      long[name] = why;
    }
  }
  // The reader does find the app's alerts.
  expect(alerts).toBeGreaterThan(20);
  expect(long).toEqual(WITHIN_THREE);
});

test("nobody takes the alert out of its name to get around this", () => {
  const renamed = sourceFiles(APP)
    .filter((path) => !path.endsWith(join("ui", "askChoices.ts")))
    .filter((path) =>
      /\{[^}]*\balert\b[^}]*\}\s*=\s*Alert\b|=\s*Alert\.alert\b|\bAlert\s*\[/.test(
        readFileSync(path, "utf8"),
      ),
    )
    .map((path) => relative(APP, path).split(sep).join("/"));
  expect(renamed).toEqual([]);
});
