/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";

import { keyboardToneOf } from "./keyboardTone";

/**
 * The keyboard follows the tone (TASK-540, U11): each field takes
 * `keyboardAppearance={keyboardTone}`, none writes a look by hand, as no
 * colour is written by hand. This test reads the app's code.
 */

const SRC = join(__dirname, "..");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

test("the keyboard is dark on the dark tone, light on the light one", () => {
  expect(keyboardToneOf("dark")).toBe("dark");
  expect(keyboardToneOf("light")).toBe("light");
});

test("no field writes the keyboard's look by hand", () => {
  const byHand = sourceFiles(SRC)
    .filter((path) => /keyboardAppearance="/.test(readFileSync(path, "utf8")))
    .map((path) => relative(SRC, path).split(sep).join("/"));
  expect(byHand).toEqual([]);
});
