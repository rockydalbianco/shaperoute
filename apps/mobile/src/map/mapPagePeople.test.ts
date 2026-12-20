/**
 * The map page's script run against a stand-in for MapLibre (TASK-612 part
 * B): who was there at a group outing, each one's line in its own colour
 * over the planned route; the map framed on them; none clears them.
 */
import vm from "node:vm";

import type { LatLon } from "@shaperoute/shared-types";

import { buildMapPage } from "./mapPage";
import { showPeople, showRoute, type ToPage } from "./messages";

type Geometry = { type: string; coordinates: unknown };
type Drawn = { type?: string; geometry?: Geometry; features?: unknown[] };
type Layer = { id: string; type: string; source?: string; paint?: unknown };

/** The page's own scripts, the ones with no `src`, run in order. */
function runPage() {
  const sources = new Map<string, Drawn>();
  const layers: Layer[] = [];
  let fits = 0;
  class Map_ {
    dragPan = { enable() {}, disable() {} };
    doubleClickZoom = { enable() {}, disable() {} };
    addControl() {}
    on() {}
    once(event: string, then: () => void) {
      if (event === "style.load") {
        then();
      }
    }
    addSource(name: string, source: { data: Drawn }) {
      sources.set(name, source.data);
    }
    addLayer(layer: Layer) {
      layers.push(layer);
    }
    getSource(name: string) {
      return sources.has(name)
        ? { setData: (data: Drawn) => sources.set(name, data) }
        : undefined;
    }
    setFeatureState() {}
    fitBounds() {
      fits += 1;
    }
    getCanvasContainer() {
      return { style: {}, addEventListener() {} };
    }
  }
  class Bounds {
    extend() {
      return this;
    }
  }
  const context: Record<string, unknown> = {
    maplibregl: { Map: Map_, LngLatBounds: Bounds, AttributionControl: class {} },
    ReactNativeWebView: { postMessage() {} },
  };
  context.window = context;
  vm.createContext(context);
  const scripts = [...buildMapPage().matchAll(/<script>([\s\S]*?)<\/script>/g)];
  for (const [, code] of scripts) {
    vm.runInContext(code, context);
  }
  const page = context.shaperoute as { receive: (message: ToPage) => void };
  return {
    layers,
    // Through JSON, as injectJavaScript delivers it.
    send: (message: ToPage) => page.receive(JSON.parse(JSON.stringify(message))),
    /** What a source of the map holds. */
    held: (name: string) => sources.get(name),
    /** How many times the map was framed. */
    fits: () => fits,
  };
}

const ANNA: LatLon[] = [
  [46.0103, 11.2891],
  [46.0121, 11.2934],
  [46.0103, 11.2891],
];
const LUCA: LatLon[] = [
  [46.0101, 11.2889],
  [46.0302, 11.3101],
];
const ROUTE: LatLon[] = [
  [46.0101, 11.289],
  [46.011, 11.29],
];
const lngLat = (line: LatLon[]) => line.map(([lat, lon]) => [lon, lat]);

test("the lines of who was there are over the planned route", () => {
  const page = runPage();
  const ids = page.layers.map((layer) => layer.id);
  expect(ids.indexOf("people")).toBeGreaterThan(ids.indexOf("route"));
  const layer = page.layers.find(({ id }) => id === "people");
  expect(layer).toMatchObject({
    type: "line",
    source: "people",
    paint: { "line-color": ["get", "colour"] },
  });
});

test("nothing is drawn until the app sends who was there", () => {
  const page = runPage();
  expect(page.held("people")).toEqual({ type: "FeatureCollection", features: [] });
});

test("each one is a line of their own, in their colour, framed", () => {
  const page = runPage();
  page.send(
    showPeople(
      [
        { line: ANNA, colour: "#111111" },
        { line: LUCA, colour: "#222222" },
      ],
      [ROUTE],
    ),
  );
  expect(page.held("people")?.features).toEqual([
    {
      type: "Feature",
      properties: { colour: "#111111" },
      geometry: { type: "LineString", coordinates: lngLat(ANNA) },
    },
    {
      type: "Feature",
      properties: { colour: "#222222" },
      geometry: { type: "LineString", coordinates: lngLat(LUCA) },
    },
  ]);
  expect(page.fits()).toBe(1);
});

test("none clears them without moving the map", () => {
  const page = runPage();
  page.send(showRoute(ROUTE));
  page.send(showPeople([{ line: ANNA, colour: "#111111" }]));
  const framed = page.fits();
  page.send(showPeople([]));
  expect(page.held("people")).toEqual({ type: "FeatureCollection", features: [] });
  expect(page.fits()).toBe(framed);
});
