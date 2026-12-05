/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";
import ts from "typescript";

/**
 * A radio button tells a screen reader it is on with `checked`, not
 * `selected` (TASK-541): TalkBack says nothing for a radio «selected». This
 * test reads every element of the app's code written with
 * `accessibilityRole="radio"`, as TypeScript reads it, and finds any whose
 * `accessibilityState` says `selected`.
 */

const SRC = join(__dirname, "..");

/** Still to do in TASK-541 part B, which empties this list. */
const PART_B: readonly string[] = [
  "nutrition/WeightGoalSheet.tsx",
  "nutrition/WeightPage.tsx",
];

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [path] : [];
  });
}

function attribute(
  attributes: ts.JsxAttributes,
  name: string,
): ts.JsxAttribute | undefined {
  return attributes.properties.find(
    (one): one is ts.JsxAttribute =>
      ts.isJsxAttribute(one) && ts.isIdentifier(one.name) && one.name.text === name,
  );
}

function isRadio(attributes: ts.JsxAttributes): boolean {
  const role = attribute(attributes, "accessibilityRole")?.initializer;
  return role !== undefined && ts.isStringLiteral(role) && role.text === "radio";
}

/** Whether the element's `accessibilityState={{ … }}` has a `selected`. */
function saysSelected(attributes: ts.JsxAttributes): boolean {
  const state = attribute(attributes, "accessibilityState")?.initializer;
  if (
    state === undefined ||
    !ts.isJsxExpression(state) ||
    state.expression === undefined
  ) {
    return false;
  }
  const value = state.expression;
  if (!ts.isObjectLiteralExpression(value)) {
    return false;
  }
  return value.properties.some(
    (one) =>
      (ts.isPropertyAssignment(one) || ts.isShorthandPropertyAssignment(one)) &&
      ts.isIdentifier(one.name) &&
      one.name.text === "selected",
  );
}

/** «file:line» of every radio that says `selected`. */
function selectedRadios(): string[] {
  const found: string[] = [];
  for (const path of sourceFiles(SRC)) {
    const text = readFileSync(path, "utf8");
    if (!text.includes('accessibilityRole="radio"')) {
      continue;
    }
    const file = ts.createSourceFile(
      path,
      text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const visit = (node: ts.Node) => {
      if (
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        isRadio(node.attributes) &&
        saysSelected(node.attributes)
      ) {
        const { line } = file.getLineAndCharacterOfPosition(node.getStart());
        const name = relative(SRC, path);
        if (!PART_B.includes(name)) {
          found.push(`${name}:${line + 1}`);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return found;
}

test("the app's code has radio buttons to read", () => {
  const radios = sourceFiles(SRC).filter((path) =>
    readFileSync(path, "utf8").includes('accessibilityRole="radio"'),
  );
  expect(radios.length).toBeGreaterThan(20);
});

test("no radio button says «selected»: it is «checked»", () => {
  expect(selectedRadios()).toEqual([]);
});
