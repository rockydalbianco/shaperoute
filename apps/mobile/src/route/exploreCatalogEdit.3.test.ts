import { PARTS, checkRoutes, routesOfPart } from "./exploreCatalogEditCases";

// Part 3 of the check of «Edit the drawing» on the catalog of «Explore»
// (TASK-432, split by TASK-559 C4): see exploreCatalogEditCases.ts.
test(`every route of part 3 of ${PARTS} of the catalog has a drawing to edit, run once`, () => {
  checkRoutes(routesOfPart(3));
}, 60_000);
