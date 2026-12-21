/**
 * The map of «Flight analysis» (TASK-479 part F3c): where the pilot was at
 * a time, the next time of the replay, what the page is told, and the page
 * itself run against a stand-in for MapLibre.
 */
import vm from "node:vm";

import { PITCH_3D, TERRAIN_SPEC } from "../map/mapKindStyle";
import { color } from "../theme/tokens";
import {
  analysisFlightOf,
  buildAnalysisMapPage,
  FIT_PADDING_PX,
  flightBounds,
  nextReplayMs,
  pilotAt,
  REPLAY_TICK_MS,
  replayStartMs,
  thermalFeatures,
  TILT_ZOOM_OUT,
} from "./analysisMapPage";
import { analysisOf } from "./flightAnalysis";
import { type FlightFix, flightFixesOf } from "./flightArchive";
import { TRACK_WIDTH, VARIO_STOPS } from "./flightMapPage";
import { flightOf, T0 } from "./syntheticFlight";
import type { XcScore } from "./xcScore";

const FIXES = flightFixesOf(
  flightOf(
    [
      { kind: "glide", seconds: 120, airspeedMps: 10, headingDeg: 90, varioMps: -1 },
      {
        kind: "circle",
        seconds: 240,
        airspeedMps: 10,
        turnSeconds: 22,
        direction: 1,
        varioMps: 2.3,
      },
      { kind: "glide", seconds: 120, airspeedMps: 10, headingDeg: 180, varioMps: -1 },
    ],
    { fromAltM: 2000 },
  ),
);

describe("the replay", () => {
  it("moves the cursor a tick times the speed, never past the landing", () => {
    expect(nextReplayMs(T0, 1, T0 + 60_000)).toBe(T0 + REPLAY_TICK_MS);
    expect(nextReplayMs(T0, 60, T0 + 60_000)).toBe(T0 + REPLAY_TICK_MS * 60);
    expect(nextReplayMs(T0 + 59_000, 60, T0 + 60_000)).toBe(T0 + 60_000);
  });

  it("starts from the cursor, or from the take-off", () => {
    expect(replayStartMs(null, T0, T0 + 1000)).toBe(T0);
    expect(replayStartMs(T0 + 500, T0, T0 + 1000)).toBe(T0 + 500);
    // At the end: again from the start.
    expect(replayStartMs(T0 + 1000, T0, T0 + 1000)).toBe(T0);
  });
});

describe("pilotAt", () => {
  const two: FlightFix[] = [
    { timeMs: T0, point: [45, 10], altM: 1000 },
    { timeMs: T0 + 10_000, point: [45.01, 10], altM: 1000 },
    { timeMs: T0 + 20_000, point: [45.01, 10.01], altM: 1000 },
  ];

  it("is between the two fixes around the time, going their way", () => {
    const place = pilotAt(two, T0 + 5_000)!;
    expect(place.point[0]).toBeCloseTo(45.005, 6);
    expect(place.point[1]).toBeCloseTo(10, 6);
    // North.
    expect(place.headingDeg).toBeCloseTo(0, 0);
    const east = pilotAt(two, T0 + 15_000)!;
    expect(east.point[1]).toBeCloseTo(10.005, 6);
    expect(east.headingDeg).toBeCloseTo(90, 0);
  });

  it("before the first fix, the first; after the last, the last", () => {
    expect(pilotAt(two, T0 - 1)!.point).toEqual([45, 10]);
    expect(pilotAt(two, T0 + 99_000)!.point).toEqual([45.01, 10.01]);
    expect(pilotAt([], T0)).toBeNull();
  });

  it("finds the time in a long flight", () => {
    const at = FIXES[200].timeMs;
    expect(pilotAt(FIXES, at)!.point).toEqual(FIXES[200].point);
  });
});

describe("what the page is told", () => {
  it("each thermal with its average climb in the pilot's unit", () => {
    const thermals = analysisOf(FIXES)!.thermals;
    const features = thermalFeatures(thermals, "mps").features;
    expect(features).toHaveLength(1);
    expect(features[0].properties.label).toMatch(/^\+2\.\d m\/s$/);
    expect(features[0].geometry.coordinates).toEqual([
      thermals[0].centre[1],
      thermals[0].centre[0],
    ]);
    expect(thermalFeatures(thermals, "fpm").features[0].properties.label).toMatch(
      / ft\/min$/,
    );
  });

  it("the flight's box, the take-off, the track and the score", () => {
    const [[west, south], [east, north]] = flightBounds(FIXES)!;
    expect(west).toBeLessThan(east);
    expect(south).toBeLessThan(north);
    expect(flightBounds([])).toBeNull();
    const xc: XcScore = {
      kind: "free",
      closed: false,
      multiplier: 1,
      distanceKm: 2,
      points: 2,
      start: FIXES[0].point,
      turnpoints: [FIXES[100].point],
      finish: FIXES[FIXES.length - 1].point,
      closingKm: null,
    };
    const flight = analysisFlightOf(FIXES, [], xc, "mps")!;
    expect(flight.takeoff).toEqual([FIXES[0].point[1], FIXES[0].point[0]]);
    expect(flight.track.features.length).toBeGreaterThan(1);
    expect(flight.xc).toMatchObject({ type: "FeatureCollection" });
    expect(analysisFlightOf(FIXES, [], null, "mps")!.xc).toEqual({
      type: "FeatureCollection",
      features: [],
    });
    expect(analysisFlightOf([], [], null, "mps")).toBeNull();
  });
});

type Layer = { id: string; paint?: Record<string, unknown> };

function runPage() {
  const posts: Record<string, unknown>[] = [];
  const sources = new Map<
    string,
    { data: unknown; setData: (data: unknown) => void }
  >();
  const layers: Layer[] = [];
  const handlers = new Map<string, () => void>();
  const fits: unknown[][] = [];
  const eases: Record<string, unknown>[] = [];
  let terrain: unknown = "unset";
  const marker = { lngLat: null as unknown, rotation: null as unknown, added: 0 };
  class Map_ {
    addControl() {}
    on(event: string, handler: () => void) {
      handlers.set(event, handler);
    }
    once(event: string, handler: () => void) {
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
    getLayer(id: string) {
      return { id };
    }
    setLayoutProperty() {}
    setTerrain(value: unknown) {
      terrain = value;
    }
    getZoom() {
      return 12;
    }
    fitBounds(...args: unknown[]) {
      fits.push(args);
    }
    easeTo(options: Record<string, unknown>) {
      eases.push(options);
    }
  }
  class Marker {
    setLngLat(value: unknown) {
      marker.lngLat = value;
      return this;
    }
    setRotation(value: unknown) {
      marker.rotation = value;
      return this;
    }
    addTo() {
      marker.added += 1;
      return this;
    }
  }
  const context: Record<string, unknown> = {
    maplibregl: { Map: Map_, Marker, AttributionControl: class {} },
    JSON,
    document: { createElement: () => ({}) },
    ReactNativeWebView: {
      postMessage: (text: string) =>
        posts.push(JSON.parse(text) as Record<string, unknown>),
    },
  };
  context.window = context;
  vm.createContext(context);
  for (const [, code] of buildAnalysisMapPage(color, "it").matchAll(
    /<script>([\s\S]*?)<\/script>/g,
  )) {
    vm.runInContext(code, context);
  }
  const analysis = context.analysis as {
    setFlight: (flight: unknown) => void;
    setPilot: (lat: number, lon: number, heading: number | null) => void;
  };
  return {
    posts,
    layers,
    fits,
    eases,
    marker,
    terrain: () => terrain,
    load: () => handlers.get("load")!(),
    data: (id: string) => sources.get(id)?.data,
    analysis,
  };
}

describe("the page", () => {
  it("draws the hills in 3D and the track in the colours of the climb", () => {
    const page = runPage();
    page.load();
    expect(page.terrain()).toEqual(TERRAIN_SPEC);
    const track = page.layers.find((layer) => layer.id === "analysis-track")!;
    expect(track.paint?.["line-width"]).toBe(TRACK_WIDTH);
    expect(track.paint?.["line-color"]).toEqual([
      "interpolate",
      ["linear"],
      ["get", "v"],
      ...VARIO_STOPS.flat(),
    ]);
    expect(page.posts).toContainEqual({ type: "ready" });
  });

  it("is told the flight: drawn, all of it in view, tilted", () => {
    const page = runPage();
    page.load();
    const flight = analysisFlightOf(FIXES, analysisOf(FIXES)!.thermals, null, "mps")!;
    page.analysis.setFlight(JSON.parse(JSON.stringify(flight)));
    expect(page.data("analysis-track")).toEqual(flight.track);
    expect(page.data("analysis-thermals")).toEqual(flight.thermals);
    expect(page.data("analysis-takeoff")).toMatchObject({
      geometry: { coordinates: flight.takeoff },
    });
    expect(page.fits[0]).toEqual([
      flight.bounds,
      { padding: FIT_PADDING_PX, duration: 0 },
    ]);
    expect(page.eases[0]).toMatchObject({ pitch: PITCH_3D, zoom: 12 - TILT_ZOOM_OUT });
  });

  it("moves the pilot, shown once, turned their way", () => {
    const page = runPage();
    page.load();
    page.analysis.setPilot(45.1, 10.2, 270);
    page.analysis.setPilot(45.2, 10.3, null);
    expect(page.marker.lngLat).toEqual([10.3, 45.2]);
    expect(page.marker.rotation).toBe(270);
    expect(page.marker.added).toBe(1);
  });

  it("says so without MapLibre", () => {
    const posts: unknown[] = [];
    const context: Record<string, unknown> = {
      JSON,
      ReactNativeWebView: {
        postMessage: (text: string) => posts.push(JSON.parse(text)),
      },
    };
    context.window = context;
    vm.createContext(context);
    for (const [, code] of buildAnalysisMapPage(color, "en").matchAll(
      /<script>([\s\S]*?)<\/script>/g,
    )) {
      vm.runInContext(code, context);
    }
    expect(posts).toEqual([{ type: "error" }]);
  });
});
