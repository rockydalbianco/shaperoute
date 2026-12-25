/**
 * The map of the two taps on the pitch's corners (TASK-552 part B5c) run
 * against a stand-in for MapLibre: it opens on the track, a tap tells
 * where, the corners and the pitch are drawn as the phone says, never in
 * the route's yellow, and OpenStreetMap is credited unfolded.
 */
import type { LatLon, MatchPitch } from "@shaperoute/shared-types";
import vm from "node:vm";

import { matchHeat } from "../theme/matchHeat";
import { color } from "../theme/tokens";
import {
  ATTRIBUTION,
  boundsOf,
  buildPitchCornersMapPage,
  parsePitchCornersMapMessage,
  pitchCollection,
  tapsCollection,
} from "./pitchCornersMapPage";

type Layer = { id: string; paint?: Record<string, unknown> };
type Handler = (event?: unknown) => void;

const TRACK: LatLon[] = [
  [46.067, 11.1209],
  [46.0679, 11.1222],
  [46.0674, 11.1215],
];
const PITCH: MatchPitch = {
  corners: [
    [46.067, 11.1209],
    [46.0673, 11.1221],
    [46.0679, 11.1219],
    [46.0676, 11.1206],
  ],
  source: "taps",
};

function runPage(track: LatLon[] = TRACK, maplibre = true) {
  const posts: Record<string, unknown>[] = [];
  const sources = new Map<string, { data: unknown; setData: (d: unknown) => void }>();
  const layers: Layer[] = [];
  const handlers = new Map<string, Handler>();
  const made: Record<string, unknown>[] = [];
  const attributions: Record<string, unknown>[] = [];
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
  }
  class AttributionControl {
    constructor(options: Record<string, unknown>) {
      attributions.push(options);
    }
  }
  const context: Record<string, unknown> = {
    JSON,
    ReactNativeWebView: {
      postMessage: (text: string) =>
        posts.push(JSON.parse(text) as Record<string, unknown>),
    },
  };
  if (maplibre) {
    context.maplibregl = { Map: Map_, AttributionControl };
  }
  context.window = context;
  vm.createContext(context);
  for (const [, code] of buildPitchCornersMapPage(color, "it", track).matchAll(
    /<script>([\s\S]*?)<\/script>/g,
  )) {
    vm.runInContext(code, context);
  }
  const corners = context.corners as {
    setTaps: (data: unknown) => void;
    setPitch: (data: unknown) => void;
  };
  return { posts, sources, layers, handlers, made, attributions, corners };
}

test("it opens on the track, which cannot turn, OpenStreetMap credited", () => {
  const page = runPage();
  expect(page.made[0].bounds).toEqual(boundsOf(TRACK));
  expect(page.made[0].dragRotate).toBe(false);
  expect(page.attributions[0]).toEqual({
    compact: false,
    customAttribution: ATTRIBUTION,
  });
  page.handlers.get("load")?.();
  expect(page.posts).toContainEqual({ type: "ready" });
  const track = page.sources.get("track")?.data as {
    geometry: { coordinates: number[][] };
  };
  expect(track.geometry.coordinates[0]).toEqual([11.1209, 46.067]);
});

test("a tap tells where, as (lat, lon)", () => {
  const page = runPage();
  page.handlers.get("load")?.();
  page.handlers.get("click")?.({ lngLat: { lat: 46.0675, lng: 11.1216 } });
  expect(page.posts).toContainEqual({ type: "tap", lat: 46.0675, lon: 11.1216 });
});

test("the corners and the pitch are drawn as the phone says", () => {
  const page = runPage();
  page.handlers.get("load")?.();
  page.corners.setTaps(tapsCollection([TRACK[0], TRACK[1]]));
  page.corners.setPitch(pitchCollection(PITCH));
  const taps = page.sources.get("taps")?.data as { features: unknown[] };
  expect(taps.features).toHaveLength(2);
  const pitch = page.sources.get("pitch")?.data as {
    features: { geometry: { coordinates: number[][][] } }[];
  };
  // The ring closed, in (lon, lat).
  expect(pitch.features[0].geometry.coordinates[0]).toHaveLength(5);
  expect(pitch.features[0].geometry.coordinates[0][0]).toEqual([11.1209, 46.067]);
  page.corners.setPitch(pitchCollection(null));
  expect((page.sources.get("pitch")?.data as { features: unknown[] }).features).toEqual(
    [],
  );
});

test("never the route's yellow", () => {
  const page = runPage();
  page.handlers.get("load")?.();
  const paints = JSON.stringify(page.layers.map((layer) => layer.paint));
  expect(paints).not.toContain(color.accent);
  expect(paints).toContain(matchHeat);
});

test("without MapLibre or without a track, the page says so", () => {
  expect(runPage(TRACK, false).posts).toEqual([{ type: "error" }]);
  expect(runPage([]).posts).toEqual([{ type: "error" }]);
});

test("only its own messages are read", () => {
  expect(parsePitchCornersMapMessage('{"type":"ready"}')).toEqual({ type: "ready" });
  expect(parsePitchCornersMapMessage('{"type":"tap","lat":46,"lon":11}')).toEqual({
    type: "tap",
    lat: 46,
    lon: 11,
  });
  expect(parsePitchCornersMapMessage('{"type":"tap","lat":91,"lon":11}')).toBeNull();
  expect(parsePitchCornersMapMessage('{"type":"tap","lat":"46"}')).toBeNull();
  expect(parsePitchCornersMapMessage('{"type":"box"}')).toBeNull();
  expect(parsePitchCornersMapMessage("not json")).toBeNull();
});
