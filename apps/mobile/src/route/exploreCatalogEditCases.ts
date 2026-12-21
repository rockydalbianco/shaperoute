/// <reference types="node" />

import { readdirSync, readFileSync } from "fs";
import { join } from "path";

import type { LatLon } from "@shaperoute/shared-types";

import { metresBetween } from "../map/coordinates";
import { drawingOf } from "../mapdraw/edit";
import { distanceOf } from "../mapdraw/figure";
import { routeTrack } from "./figureLines";

/**
 * «Edit the drawing» on every route of the catalog of «Explore» (TASK-432):
 * the card shows the button only when the line of the route makes a
 * drawing (`cardTrack` in App.tsx). Before, 334 of the 575 routes of the
 * catalog crossed themselves and made none: no button. Now such a route is
 * the loop of TASK-428 hung on a ring at its start, or the closed outline
 * `firstLineOf` finds of all its points.
 *
 * A word written letter by letter (TASK-441) is not a loop: it ends at its
 * last letter, far from its start. Its drawing is its whole line, the walks
 * between the letters too, closed by the straight side back, as the words of
 * a city's examples are edited: it asks the route and that side, no more.
 *
 * Test files only. The whole catalog took one test 66 s against its 60 s
 * limit in CI, so the routes are checked in PARTS files side by side
 * (TASK-559 C4), `exploreCatalogEdit.<part>.test.ts`; exploreCatalogEdit.test.ts
 * checks that the parts together are the whole catalog.
 */

export const PARTS = 4;

type RouteFile = {
  shape?: string;
  word?: string;
  distance_m?: number;
  points: LatLon[];
  walks?: [number, number][];
};

export type CatalogRoute = { name: string; points: LatLon[]; inPieces: boolean };

/** Every route of the catalog (`catalog/`): the seed of each city and
 * MuW's own drawings, by their points, in the order of their files. */
export function catalogRoutes(): CatalogRoute[] {
  const catalog = join(__dirname, "..", "..", "..", "..", "catalog");
  const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
  const seed = readdirSync(join(catalog, "seed"))
    .sort()
    .flatMap((file) =>
      (read(join(catalog, "seed", file)).routes as RouteFile[]).map(
        (route): CatalogRoute => ({
          name: `${file} ${route.shape ?? route.word} ${route.distance_m}`,
          points: route.points,
          inPieces: route.walks !== undefined,
        }),
      ),
    );
  const muw = readdirSync(join(catalog, "muw_routes"))
    .sort()
    .map((file): CatalogRoute => ({
      name: file,
      points: (read(join(catalog, "muw_routes", file)) as RouteFile).points,
      inPieces: false,
    }));
  return [...seed, ...muw];
}

/** The routes of one part, 1 to PARTS: every PARTS-th route, so each part
 * has a share of every city and of the words in pieces. */
export function routesOfPart(part: number, routes = catalogRoutes()): CatalogRoute[] {
  return routes.filter((_, index) => index % PARTS === part - 1);
}

/** The length of a route, in metres. */
function lengthOf(points: LatLon[]): number {
  return points
    .slice(1)
    .reduce((total, p, i) => total + metresBetween(points[i], p), 0);
}

/** Throws, naming the route, at the first route without a drawing to edit
 * or whose drawing asks more than the route itself. */
export function checkRoutes(routes: CatalogRoute[]): void {
  for (const { name, points, inPieces } of routes) {
    const track = routeTrack(points);
    const drawing = track === null ? null : drawingOf(track.lines);
    if (track === null || drawing === null) {
      throw new Error(`${name} makes no drawing: no «Edit the drawing»`);
    }
    // Never out and back: at most the route itself (simplified, a little
    // less).
    const asked = distanceOf({
      figure: drawing,
      centre: track.centre,
      unitM: track.unitM,
    });
    // A word in pieces is closed by the side from its end back to its start.
    const back = inPieces ? metresBetween(points[points.length - 1], points[0]) : 0;
    const ratio = asked / (lengthOf(points) + back);
    if (ratio > 1.02) {
      throw new Error(`${name} asks ${ratio.toFixed(2)} times the route`);
    }
  }
}
