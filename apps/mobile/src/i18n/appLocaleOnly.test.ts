/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";
import ts from "typescript";

/**
 * Dates, times and numbers are written in the app's language, the one
 * chosen in «Settings», never in the phone's (TASK-539 part B, the user's
 * choice of 2026-12-04): with the app in Italian on a phone in English a
 * group run said «Fri, 4 Dec». `toLocaleDateString`, `toLocaleTimeString`
 * and `toLocaleString` without a language, or with `undefined`, take the
 * phone's; this test reads the app's code, as TypeScript reads it, and
 * finds every such call.
 */

const APP = join(__dirname, "..", "..");
const METHODS = new Set(["toLocaleString", "toLocaleDateString", "toLocaleTimeString"]);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** True when `call` names no language: nothing, or `undefined`. */
function noLanguage(call: ts.CallExpression): boolean {
  const first = call.arguments[0];
  return first === undefined || (ts.isIdentifier(first) && first.text === "undefined");
}

/** «src/x.tsx:12 toLocaleString()» for each call in the phone's language. */
function phoneLocaleCalls(source: string, where: string): string[] {
  const file = ts.createSourceFile(
    where,
    source,
    ts.ScriptTarget.Latest,
    true,
    where.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      METHODS.has(node.expression.name.text) &&
      noLanguage(node)
    ) {
      const { line } = file.getLineAndCharacterOfPosition(node.getStart());
      found.push(`${where}:${line + 1} ${node.expression.name.text}()`);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

test("the app writes dates, times and numbers in its own language", () => {
  const files = [join(APP, "App.tsx"), ...sourceFiles(join(APP, "src"))];
  const found = files.flatMap((path) =>
    phoneLocaleCalls(readFileSync(path, "utf8"), relative(APP, path)),
  );
  expect(found).toEqual([]);
});

test("the check finds a call without a language and one with undefined", () => {
  const source = [
    "const a = n.toLocaleString();",
    "const b = d.toLocaleDateString(undefined, { day: 'numeric' });",
    "const c = d.toLocaleTimeString(appLanguage(), { hour: '2-digit' });",
    "const e = n.toLocaleString('it');",
  ].join("\n");
  expect(phoneLocaleCalls(source, "x.ts")).toEqual([
    "x.ts:1 toLocaleString()",
    "x.ts:2 toLocaleDateString()",
  ]);
});
