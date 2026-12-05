/// <reference types="node" />

import { readdirSync } from "fs";

import { PARTS, catalogRoutes, routesOfPart } from "./exploreCatalogEditCases";

/**
 * «Edit the drawing» on every route of the catalog of «Explore» (TASK-432) is
 * checked in PARTS files, `exploreCatalogEdit.<part>.test.ts` (TASK-559 C4).
 * Here: those parts together are the whole catalog, each route once, so no
 * route goes unchecked.
 */

test("the parts of the check are every route of the catalog, each once", () => {
  const routes = catalogRoutes();
  expect(routes.length).toBeGreaterThan(500);
  const parts = Array.from({ length: PARTS }, (_, i) => routesOfPart(i + 1, routes));
  expect(parts.every((part) => part.length > 0)).toBe(true);
  const names = (list: { name: string }[]) => list.map(({ name }) => name).sort();
  expect(names(parts.flat())).toEqual(names(routes));
  // The words written letter by letter are there, and are looked at.
  expect(routes.filter(({ inPieces }) => inPieces).length).toBeGreaterThan(100);
});

test("every part has its test file", () => {
  const files = readdirSync(__dirname).filter((file) =>
    /^exploreCatalogEdit\.\d+\.test\.ts$/.test(file),
  );
  expect(files.sort()).toEqual(
    Array.from(
      { length: PARTS },
      (_, i) => `exploreCatalogEdit.${i + 1}.test.ts`,
    ).sort(),
  );
});
