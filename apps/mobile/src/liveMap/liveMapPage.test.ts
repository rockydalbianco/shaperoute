/**
 * The Live map's page (TASK-592 part D) run against a stand-in for
 * MapLibre: the box it shows told when it stops; who one follows a dot
 * with the name, anybody else a zone around the cell's centre as the
 * server sent it; the colours of the kinds of sport and never the route's
 * yellow; a tap telling who, or that it fell elsewhere; OpenStreetMap
 * credited unfolded.
 */
import liveMap from "@shaperoute/shared-types/fixtures/live-map.json";
import { LIVE_MAP_CELL_M, type LiveMapView } from "@shaperoute/shared-types";
import vm from "node:vm";

import { color } from "../theme/tokens";
import {
  ATTRIBUTION,
  buildLiveMapPage,
  dotsCollection,
  DOT_RADIUS,
  parseLiveMapMessage,
  PLACE_ZOOM,
  PULSE_MS,
  PULSE_RADIUS,
  PULSE_STILL_RADIUS,
  SELECTED_RADIUS,
  START_CENTER,
  START_ZOOM,
  ZONE_RADIUS_M,
  zoneRadiusAtZoom0,
} from "./liveMapPage";
import type { LiveMapColours } from "./sportColour";

const VIEW = liveMap as LiveMapView;
const [ADA, GRACE] = VIEW.dots;

/** Stand-ins for the theme's colours: what matters is which goes where. */
const COLOURS: LiveMapColours = {
  foot: "foot-colour",
  wheels: "wheels-colour",
  water: "water-colour",
  field: "field-colour",
  snow: "snow-colour",
  air: "air-colour",
  other: "other-colour",
};

type Layer = {
  id: string;
  filter?: unknown;
  minzoom?: number;
  paint?: Record<string, unknown>;
};
type Handler = (event?: unknown) => void;
type Source = { data: unknown; promoteId?: string; setData: (d: unknown) => void };

function runPage(center: [number, number] | null = null, still = false) {
  const posts: Record<string, unknown>[] = [];
  const filters = new Map<string, unknown>();
  const paints: [string, string, unknown][] = [];
  const beats: { every: number; run: () => void }[] = [];
  const stopped: unknown[] = [];
  const sources = new Map<string, Source>();
  const layers: Layer[] = [];
  const handlers = new Map<string, Handler>();
  const states = new Map<unknown, unknown>();
  const made: Record<string, unknown>[] = [];
  const attributions: Record<string, unknown>[] = [];
  const eases: Record<string, unknown>[] = [];
  const queries: unknown[] = [];
  let under: unknown[] = [];
  class Map_ {
    constructor(options: Record<string, unknown>) {
      made.push(options);
    }
    touchZoomRotate = { disableRotation() {} };
    addControl() {}
    on(event: string, handler: Handler) {
      handlers.set(event, handler);
    }
    once(event: string, handler: Handler) {
      handlers.set(event, handler);
    }
    addSource(id: string, source: { data: unknown; promoteId?: string }) {
      const entry: Source = {
        data: source.data,
        promoteId: source.promoteId,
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
    queryRenderedFeatures(point: unknown, options: unknown) {
      queries.push([point, options]);
      return under;
    }
    setFeatureState(feature: { id: unknown }, state: { selected: boolean }) {
      states.set(feature.id, state.selected);
    }
    easeTo(options: Record<string, unknown>) {
      eases.push(options);
    }
    setFilter(id: string, filter: unknown) {
      filters.set(id, filter);
    }
    setPaintProperty(id: string, name: string, value: unknown) {
      paints.push([id, name, value]);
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
    matchMedia: (query: string) => ({
      matches: still && query === "(prefers-reduced-motion: reduce)",
    }),
    setInterval: (run: () => void, every: number) => {
      beats.push({ every, run });
      return beats.length;
    },
    clearInterval: (id: unknown) => {
      stopped.push(id);
    },
    // The second half of a beat, at once.
    setTimeout: (run: () => void) => run(),
    ReactNativeWebView: {
      postMessage: (text: string) =>
        posts.push(JSON.parse(text) as Record<string, unknown>),
    },
  };
  context.window = context;
  vm.createContext(context);
  for (const [, code] of buildLiveMapPage(color, "it", COLOURS, center).matchAll(
    /<script>([\s\S]*?)<\/script>/g,
  )) {
    vm.runInContext(code, context);
  }
  const page = context.liveMap as {
    setDots: (data: unknown) => void;
    select: (id: string | null) => void;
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
    queries,
    filters,
    paints,
    beats,
    stopped,
    page,
    tapOn: (features: unknown[]) => {
      under = features;
      handlers.get("click")!({ point: { x: 10, y: 20 } });
    },
  };
}

function layer(page: ReturnType<typeof runPage>, id: string): Layer {
  return page.layers.find((one) => one.id === id)!;
}

test("it starts on the Alps, or on a place known", () => {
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

test("without MapLibre it tells the error and draws nothing", () => {
  const posts: unknown[] = [];
  const context: Record<string, unknown> = {
    JSON,
    ReactNativeWebView: {
      postMessage: (text: string) => posts.push(JSON.parse(text)),
    },
  };
  context.window = context;
  vm.createContext(context);
  for (const [, code] of buildLiveMapPage(color, "en", COLOURS, null).matchAll(
    /<script>([\s\S]*?)<\/script>/g,
  )) {
    vm.runInContext(code, context);
  }
  expect(posts).toEqual([{ type: "error" }]);
  const page = context.liveMap as { setDots: (d: unknown) => void };
  expect(() => page.setDots(dotsCollection(VIEW.dots))).not.toThrow();
});

test("the colours of the kinds of sport, never the route's yellow", () => {
  const page = runPage();
  page.handlers.get("load")!();
  const tone = [
    "match",
    ["get", "tone"],
    "foot",
    "foot-colour",
    "wheels",
    "wheels-colour",
    "water",
    "water-colour",
    "field",
    "field-colour",
    "snow",
    "snow-colour",
    "air",
    "air-colour",
    "other-colour",
  ];
  expect(layer(page, "live-dot").paint!["circle-color"]).toEqual(tone);
  expect(layer(page, "live-zone").paint!["circle-color"]).toEqual(tone);
  expect(layer(page, "live-ring").paint!["circle-stroke-color"]).toEqual(tone);
  expect(layer(page, "live-names").paint!["text-color"]).toBe(color.text);
  expect(JSON.stringify(page.layers)).not.toContain(color.accent);
});

test("who one follows is a dot with the name, anybody else a zone with a ring", () => {
  const page = runPage();
  page.handlers.get("load")!();
  const exact = ["==", ["get", "exact"], true];
  const approximate = ["==", ["get", "exact"], false];
  expect(layer(page, "live-dot").filter).toEqual(exact);
  expect(layer(page, "live-names").filter).toEqual(exact);
  expect(layer(page, "live-zone").filter).toEqual(approximate);
  expect(layer(page, "live-ring").filter).toEqual(approximate);
  // The zone is under the ring and the dots: it never hides somebody.
  expect(page.layers.map((one) => one.id)).toEqual([
    "live-zone",
    "live-pulse",
    "live-ring",
    "live-dot",
    "live-names",
  ]);
  expect(layer(page, "live-dot").paint!["circle-radius"]).toEqual([
    "case",
    ["boolean", ["feature-state", "selected"], false],
    SELECTED_RADIUS,
    DOT_RADIUS,
  ]);
  // One's own dot has the text's colour around it.
  expect(layer(page, "live-dot").paint!["circle-stroke-color"]).toEqual([
    "case",
    ["get", "mine"],
    color.text,
    color.map.background,
  ]);
});

test("the zone is as wide on the map as on the ground, at every zoom", () => {
  const page = runPage();
  page.handlers.get("load")!();
  expect(layer(page, "live-zone").paint!["circle-radius"]).toEqual([
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    0,
    ["get", "zone"],
    24,
    ["*", ["get", "zone"], 2 ** 24],
  ]);
  // The corner of a cell: the person is always inside the zone.
  expect(ZONE_RADIUS_M).toBeCloseTo(
    Math.hypot(LIVE_MAP_CELL_M / 2, LIVE_MAP_CELL_M / 2),
    6,
  );
  // On the equator a pixel at zoom 0 is 78.27 km: at zoom 14 the zone's
  // radius is 74 pixels.
  expect(zoneRadiusAtZoom0(0) * 2 ** 14).toBeCloseTo(74.0, 1);
  // At Trento the map is stretched by 1 / cos(46°).
  expect(zoneRadiusAtZoom0(46) / zoneRadiusAtZoom0(0)).toBeCloseTo(1.4396, 3);
  expect(zoneRadiusAtZoom0(-46)).toBe(zoneRadiusAtZoom0(46));
  // Near a pole it stops growing.
  expect(Number.isFinite(zoneRadiusAtZoom0(90))).toBe(true);
  expect(zoneRadiusAtZoom0(90)).toBe(zoneRadiusAtZoom0(85));
});

test("who is on the map as the page draws them, the place as the server sent it", () => {
  const collection = dotsCollection(VIEW.dots) as {
    features: { properties: Record<string, unknown>; geometry: unknown }[];
  };
  expect(collection.features).toEqual([
    {
      type: "Feature",
      properties: {
        id: ADA.person.public_id,
        tone: "foot",
        exact: true,
        mine: false,
        paused: false,
        name: "Ada_runs",
        zone: 0,
      },
      geometry: { type: "Point", coordinates: [ADA.lon, ADA.lat] },
    },
    {
      type: "Feature",
      properties: {
        id: GRACE.person.public_id,
        tone: "wheels",
        exact: false,
        mine: false,
        paused: false,
        // No name on the map for who is not shown where they are.
        name: "",
        zone: zoneRadiusAtZoom0(GRACE.lat),
      },
      // The centre of the cell, not a digit more or less.
      geometry: { type: "Point", coordinates: [11.122316, 46.085609] },
    },
  ]);
  // Nothing else of a dot goes to the page: no live's id, no numbers.
  const text = JSON.stringify(collection);
  expect(text).not.toContain(ADA.share_id);
  expect(text).not.toContain("distance");
  expect(dotsCollection([])).toEqual({ type: "FeatureCollection", features: [] });
});

test("a pause is drawn only of who one follows, whatever comes", () => {
  const paused = (dot: (typeof VIEW.dots)[number]) =>
    (
      dotsCollection([{ ...dot, state: "paused" }]) as {
        features: { properties: { paused: boolean } }[];
      }
    ).features[0].properties.paused;
  expect(paused(ADA)).toBe(true);
  expect(paused(GRACE)).toBe(false);
});

test("the dots go to the map by the person's id, the chosen one is marked", () => {
  const page = runPage();
  page.handlers.get("load")!();
  expect(page.sources.get("live")!.promoteId).toBe("id");
  const collection = dotsCollection(VIEW.dots);
  page.page.setDots(collection);
  expect(page.sources.get("live")!.data).toBe(collection);
  page.page.select(ADA.person.public_id);
  page.page.select(GRACE.person.public_id);
  expect(page.states.get(ADA.person.public_id)).toBe(false);
  expect(page.states.get(GRACE.person.public_id)).toBe(true);
  // New dots keep the choice.
  page.states.clear();
  page.page.setDots(collection);
  expect(page.states.get(GRACE.person.public_id)).toBe(true);
  page.page.select(null);
  expect(page.states.get(GRACE.person.public_id)).toBe(false);
  page.page.center(46, 11, 13);
  expect(page.eases.at(-1)).toMatchObject({ center: [11, 46], zoom: 13 });
});

test("the one chosen has a ring that widens and fades, in the colour of their sport", () => {
  const page = runPage();
  page.handlers.get("load")!();
  const pulse = layer(page, "live-pulse");
  expect(pulse.filter).toEqual(["==", ["get", "id"], ""]);
  expect(pulse.paint!["circle-stroke-color"]).toEqual(
    layer(page, "live-dot").paint!["circle-color"],
  );
  expect(pulse.paint!["circle-opacity"]).toBe(0);
  // Under the dots: the ring never covers who it is around.
  const order = page.layers.map((one) => one.id);
  expect(order.indexOf("live-pulse")).toBeLessThan(order.indexOf("live-dot"));
  expect(order.indexOf("live-pulse")).toBeLessThan(order.indexOf("live-ring"));

  page.page.select(ADA.person.public_id);
  expect(page.filters.get("live-pulse")).toEqual([
    "==",
    ["get", "id"],
    ADA.person.public_id,
  ]);
  expect(page.beats).toHaveLength(1);
  expect(page.beats[0].every).toBe(PULSE_MS);
  const radii = () =>
    page.paints.filter(([, name]) => name === "circle-radius").map(([, , to]) => to);
  // A beat: from the dot's edge, out.
  expect(radii()).toEqual([SELECTED_RADIUS, PULSE_RADIUS]);
  expect(page.paints.at(-1)).toEqual(["live-pulse", "circle-stroke-opacity", 0]);
  page.beats[0].run();
  expect(radii()).toEqual([
    SELECTED_RADIUS,
    PULSE_RADIUS,
    SELECTED_RADIUS,
    PULSE_RADIUS,
  ]);

  // Another one: the first ring's beat stops, one beat goes on.
  page.page.select(GRACE.person.public_id);
  expect(page.stopped).toEqual([1]);
  expect(page.beats).toHaveLength(2);
  // Nobody: no ring, no beat.
  page.page.select(null);
  expect(page.stopped).toEqual([1, 2]);
  expect(page.filters.get("live-pulse")).toEqual(["==", ["get", "id"], ""]);
  expect(page.beats).toHaveLength(2);
});

test("with «Reduce Motion» the ring is there and does not move", () => {
  const page = runPage(null, true);
  page.handlers.get("load")!();
  expect(layer(page, "live-pulse").paint!["circle-radius"]).toBe(PULSE_STILL_RADIUS);
  page.page.select(ADA.person.public_id);
  expect(page.filters.get("live-pulse")).toEqual([
    "==",
    ["get", "id"],
    ADA.person.public_id,
  ]);
  expect(page.beats).toHaveLength(0);
  expect(page.paints).toHaveLength(0);
});

test("a tap tells who, or that it fell elsewhere", () => {
  const page = runPage();
  page.handlers.get("load")!();
  page.tapOn([{ properties: { id: ADA.person.public_id } }]);
  expect(page.posts.at(-1)).toEqual({ type: "dot", id: ADA.person.public_id });
  expect(page.queries.at(-1)).toEqual([
    { x: 10, y: 20 },
    { layers: ["live-dot", "live-ring", "live-zone"] },
  ]);
  page.tapOn([]);
  expect(page.posts.at(-1)).toEqual({ type: "away" });
});

test("it tells no position but the box it shows", () => {
  const page = runPage();
  page.handlers.get("load")!();
  page.page.setDots(dotsCollection(VIEW.dots));
  page.tapOn([{ properties: { id: GRACE.person.public_id } }]);
  const told = page.posts.filter((post) => post.type !== "box");
  expect(JSON.stringify(told)).not.toMatch(/lat|lon|46\.|11\./);
});

test("OpenStreetMap is credited, never folded", () => {
  const page = runPage();
  expect(page.attributions).toEqual([
    { compact: false, customAttribution: ATTRIBUTION },
  ]);
});

test("only the page's own messages are read", () => {
  expect(parseLiveMapMessage('{"type":"ready"}')).toEqual({ type: "ready" });
  expect(parseLiveMapMessage('{"type":"loaded"}')).toEqual({ type: "loaded" });
  expect(parseLiveMapMessage('{"type":"error"}')).toEqual({ type: "error" });
  expect(parseLiveMapMessage('{"type":"away"}')).toEqual({ type: "away" });
  expect(
    parseLiveMapMessage(
      '{"type":"box","south":45.9,"west":10.9,"north":46.1,"east":11.1,"zoom":11.5}',
    ),
  ).toEqual({
    type: "box",
    south: 45.9,
    west: 10.9,
    north: 46.1,
    east: 11.1,
    zoom: 11.5,
  });
  expect(parseLiveMapMessage('{"type":"dot","id":"abc"}')).toEqual({
    type: "dot",
    id: "abc",
  });
  for (const bad of [
    "not json",
    "null",
    "[]",
    '{"type":"dot"}',
    '{"type":"dot","id":7}',
    '{"type":"dot","id":""}',
    '{"type":"box","south":"45.9","west":10.9,"north":46.1,"east":11.1,"zoom":11}',
    '{"type":"box","south":45.9}',
    '{"type":"spot","id":3}',
  ]) {
    expect(parseLiveMapMessage(bad)).toBeNull();
  }
});
