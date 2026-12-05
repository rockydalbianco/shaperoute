/**
 * The map of spots' page (TASK-533 part E) run against a stand-in for
 * MapLibre: the box it shows told when it stops, the spots drawn in the
 * text's colours and never in the route's yellow (a club and a marina as a
 * ring), a tap telling the spot, the selected one bigger, and
 * OpenStreetMap credited unfolded.
 */
import box from "@shaperoute/shared-types/fixtures/water-sport-spots.json";
import type { WaterSportSpots } from "@shaperoute/shared-types";
import vm from "node:vm";

import { color } from "../theme/tokens";
import {
  ATTRIBUTION,
  buildSpotsMapPage,
  parseSpotsMapMessage,
  PLACE_ZOOM,
  spotsCollection,
  START_CENTER,
  START_ZOOM,
} from "./spotsMapPage";

type Layer = { id: string; paint?: Record<string, unknown> };
type Handler = (event?: unknown) => void;

function runPage(center: [number, number] | null = null) {
  const posts: Record<string, unknown>[] = [];
  const sources = new Map<string, { data: unknown; setData: (d: unknown) => void }>();
  const layers: Layer[] = [];
  const handlers = new Map<string, Handler>();
  const states = new Map<unknown, unknown>();
  const made: Record<string, unknown>[] = [];
  const attributions: Record<string, unknown>[] = [];
  const eases: Record<string, unknown>[] = [];
  class Map_ {
    constructor(options: Record<string, unknown>) {
      made.push(options);
    }
    touchZoomRotate = { disableRotation() {} };
    addControl() {}
    on(event: string, layerOrHandler: string | Handler, handler?: Handler) {
      if (typeof layerOrHandler === "string") {
        handlers.set(`${event}:${layerOrHandler}`, handler!);
      } else {
        handlers.set(event, layerOrHandler);
      }
    }
    once(event: string, handler: Handler) {
      handlers.set(event, handler);
    }
    addSource(id: string, source: { data: unknown }) {
      const entry = {
        data: source.data,
        setData(data: unknown) {
          entry.data = data;
        },
      };
      sources.set(id, entry);
    }
    getSource(id: string) {
      return sources.get(id);
    }
    addLayer(layer: Layer) {
      layers.push(layer);
    }
    getBounds() {
      return {
        getSouth: () => 45.9,
        getWest: () => 10.9,
        getNorth: () => 46.1,
        getEast: () => 11.1,
      };
    }
    getZoom() {
      return 11.5;
    }
    setFeatureState(feature: { id: unknown }, state: { selected: boolean }) {
      states.set(feature.id, state.selected);
    }
    easeTo(options: Record<string, unknown>) {
      eases.push(options);
    }
  }
  class AttributionControl {
    constructor(options: Record<string, unknown>) {
      attributions.push(options);
    }
  }
  const context: Record<string, unknown> = {
    maplibregl: { Map: Map_, AttributionControl },
    JSON,
    ReactNativeWebView: {
      postMessage: (text: string) =>
        posts.push(JSON.parse(text) as Record<string, unknown>),
    },
  };
  context.window = context;
  vm.createContext(context);
  for (const [, code] of buildSpotsMapPage(color, "it", center).matchAll(
    /<script>([\s\S]*?)<\/script>/g,
  )) {
    vm.runInContext(code, context);
  }
  const spots = context.spots as {
    setSpots: (data: unknown) => void;
    select: (id: number | null) => void;
    center: (lat: number, lon: number, zoom: number) => void;
  };
  return {
    posts,
    sources,
    layers,
    handlers,
    states,
    made,
    attributions,
    eases,
    spots,
  };
}

test("it starts on northern Italy's waters, or on a place known", () => {
  const start = runPage();
  expect(start.made[0].center).toEqual([START_CENTER[1], START_CENTER[0]]);
  expect(start.made[0].zoom).toBe(START_ZOOM);
  const near = runPage([46.07, 11.12]);
  expect(near.made[0].center).toEqual([11.12, 46.07]);
  expect(near.made[0].zoom).toBe(PLACE_ZOOM);
});

test("once loaded it tells it is ready and the box it shows, and again when it stops", () => {
  const page = runPage();
  page.handlers.get("load")!();
  const box = {
    type: "box",
    south: 45.9,
    west: 10.9,
    north: 46.1,
    east: 11.1,
    zoom: 11.5,
  };
  expect(page.posts).toEqual([{ type: "ready" }, box]);
  page.handlers.get("moveend")!();
  expect(page.posts[2]).toEqual(box);
});

test("the spots in the text's colours, never the route's yellow", () => {
  const page = runPage();
  page.handlers.get("load")!();
  const dot = page.layers.find((l) => l.id === "spots-dot")!;
  const ring = page.layers.find((l) => l.id === "spots-ring")!;
  expect(dot.paint!["circle-color"]).toBe(color.text);
  expect(ring.paint!["circle-stroke-color"]).toBe(color.textMuted);
  expect(JSON.stringify(page.layers)).not.toContain(color.accent);
});

test("OpenStreetMap is credited, never folded", () => {
  const page = runPage();
  expect(page.attributions).toEqual([
    { compact: false, customAttribution: ATTRIBUTION },
  ]);
  expect(ATTRIBUTION).toBe((box as WaterSportSpots).attribution);
});

test("the spots go to the map, a tap tells which, the chosen one is bigger", () => {
  const page = runPage();
  page.handlers.get("load")!();
  const collection = spotsCollection((box as WaterSportSpots).spots);
  page.spots.setSpots(collection);
  expect(page.sources.get("spots")!.data).toBe(collection);
  page.handlers.get("click:spots-ring")!({
    features: [{ properties: { id: 204 } }],
  });
  expect(page.posts.at(-1)).toEqual({ type: "spot", id: 204 });
  page.spots.select(201);
  page.spots.select(202);
  expect(page.states.get(201)).toBe(false);
  expect(page.states.get(202)).toBe(true);
  page.spots.center(46, 11, 13);
  expect(page.eases.at(-1)).toMatchObject({ center: [11, 46], zoom: 13 });
});

test("the spots as the page draws them: their id, ring and name", () => {
  const collection = spotsCollection((box as WaterSportSpots).spots) as {
    features: { id: number; properties: Record<string, unknown>; geometry: unknown }[];
  };
  expect(collection.features[0]).toEqual({
    type: "Feature",
    id: 201,
    properties: { id: 201, ring: false, name: "Spiaggia Prova" },
    geometry: { type: "Point", coordinates: [11.1214, 46.0671] },
  });
  expect(collection.features[1].properties.name).toBe("");
  // The club and the marina are rings.
  expect(collection.features.map((f) => f.properties.ring)).toEqual([
    false,
    false,
    false,
    true,
    true,
  ]);
});

test("only the page's own messages are read", () => {
  expect(parseSpotsMapMessage('{"type":"ready"}')).toEqual({ type: "ready" });
  expect(parseSpotsMapMessage('{"type":"spot","id":7}')).toEqual({
    type: "spot",
    id: 7,
  });
  expect(parseSpotsMapMessage('{"type":"spot","id":7.5}')).toBeNull();
  expect(
    parseSpotsMapMessage(
      '{"type":"box","south":1,"west":2,"north":3,"east":4,"zoom":9}',
    ),
  ).toEqual({ type: "box", south: 1, west: 2, north: 3, east: 4, zoom: 9 });
  expect(parseSpotsMapMessage('{"type":"box","south":1}')).toBeNull();
  expect(parseSpotsMapMessage("nope")).toBeNull();
});
