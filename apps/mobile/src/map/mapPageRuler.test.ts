/**
 * The ruler of «Draw on the map» on the map page (TASK-347 part E4): with
 * «Measure» a finger moves the map and a tap is told as `tapped`; the
 * page draws the ends, the dashed line between them and the distance the
 * app wrote. It never draws on the figure, and goes with it.
 */
import vm from "node:vm";

import { buildMapPage, CANVAS_ZOOM } from "./mapPage";
import {
  type CanvasMode,
  clearCanvas,
  type FromPage,
  parsePageMessage,
  setCanvas,
  setRuler,
  type ToPage,
} from "./messages";

type Touch = { clientX: number; clientY: number };
type Listener = (event: { touches: Touch[]; timeStamp: number }) => void;
type Feature = {
  properties: Record<string, unknown>;
  geometry: { type: string; coordinates: unknown };
};
type Layer = {
  id: string;
  type?: string;
  layout?: Record<string, unknown>;
  paint?: Record<string, unknown>;
};

const WIDTH = 400;
const HEIGHT = 600;
/** Pixels per degree at CANVAS_ZOOM, north up, the same both ways. */
const PX_PER_DEG = 10_000;

function runPage() {
  const listeners = new Map<string, Listener[]>();
  const data = new Map<string, { features: Feature[] }>();
  const layers: Layer[] = [];
  const view = { lng: 11, lat: 46, zoom: CANVAS_ZOOM };
  const scale = () => PX_PER_DEG * 2 ** (view.zoom - CANVAS_ZOOM);
  const handler = () => ({ enable() {}, disable() {}, isEnabled: () => true });
  const surface = {
    style: { touchAction: "" },
    clientWidth: WIDTH,
    clientHeight: HEIGHT,
    addEventListener(type: string, listener: Listener) {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
  };
  class Map_ {
    dragPan = handler();
    touchZoomRotate = handler();
    doubleClickZoom = handler();
    dragRotate = handler();
    touchPitch = handler();
    addControl() {}
    on() {}
    once(event: string, then: () => void) {
      if (event === "style.load") {
        then();
      }
    }
    addSource(name: string, source: { data?: { features: Feature[] } }) {
      if (source.data) {
        data.set(name, source.data);
      }
    }
    removeSource() {}
    addLayer(layer: Layer) {
      layers.push(layer);
    }
    removeLayer() {}
    getLayer(id: string) {
      return layers.some((layer) => layer.id === id) ? { id } : undefined;
    }
    setPaintProperty() {}
    getSource(name: string) {
      return data.has(name)
        ? {
            setData(next: { features: Feature[] }) {
              data.set(name, next);
            },
            setCoordinates() {},
            updateImage() {},
          }
        : undefined;
    }
    setFeatureState() {}
    fitBounds() {}
    easeTo() {}
    stop() {}
    getCanvasContainer() {
      return surface;
    }
    getCenter() {
      return { lng: view.lng, lat: view.lat };
    }
    getZoom() {
      return view.zoom;
    }
    jumpTo({ zoom }: { zoom: number }) {
      view.zoom = zoom;
    }
    panBy([dx, dy]: [number, number]) {
      view.lng += dx / scale();
      view.lat -= dy / scale();
    }
    project(lngLat: [number, number] | { lng: number; lat: number }) {
      const [lng, lat] = Array.isArray(lngLat) ? lngLat : [lngLat.lng, lngLat.lat];
      return {
        x: WIDTH / 2 + (lng - view.lng) * scale(),
        y: HEIGHT / 2 - (lat - view.lat) * scale(),
      };
    }
    unproject([x, y]: [number, number]) {
      return {
        lng: view.lng + (x - WIDTH / 2) / scale(),
        lat: view.lat - (y - HEIGHT / 2) / scale(),
      };
    }
  }
  class Bounds {
    extend() {
      return this;
    }
  }
  const posted: string[] = [];
  const context: Record<string, unknown> = {
    maplibregl: { Map: Map_, LngLatBounds: Bounds, AttributionControl: class {} },
    ReactNativeWebView: { postMessage: (message: string) => posted.push(message) },
  };
  context.window = context;
  vm.createContext(context);
  for (const [, code] of buildMapPage().matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    vm.runInContext(code, context);
  }
  const page = context.shaperoute as { receive: (message: ToPage) => void };
  const at = (...xy: number[]): Touch[] =>
    Array.from({ length: xy.length / 2 }, (_, i) => ({
      clientX: xy[2 * i],
      clientY: xy[2 * i + 1],
    }));
  const fire = (type: string, touches: Touch[]) =>
    (listeners.get(type) ?? []).forEach((listener) =>
      listener({ touches, timeStamp: 0 }),
    );
  return {
    view,
    layers,
    ruler: () => data.get("ruler")?.features ?? [],
    send: (message: ToPage) => page.receive(JSON.parse(JSON.stringify(message))),
    told: () =>
      posted
        .map((message) => parsePageMessage(message))
        .filter((message): message is FromPage => message !== null),
    down: (...xy: number[]) => fire("touchstart", at(...xy)),
    to: (...xy: number[]) => fire("touchmove", at(...xy)),
    up: (...left: number[]) => fire("touchend", at(...left)),
  };
}

function canvasIn(mode: CanvasMode) {
  return setCanvas({
    mode,
    lines: [
      [
        [46.0, 10.99],
        [46.0, 11.01],
      ],
    ],
    links: [false],
    bendable: [0],
    marks: [],
    centre: [46, 11],
    shrink: 0.5,
    grow: 2,
    frame: false,
  });
}

const taps = (told: FromPage[]) =>
  told.filter((m): m is Extract<FromPage, { type: "tapped" }> => m.type === "tapped");
const onFigure = (told: FromPage[]) =>
  told.filter((m) => m.type === "drawn" || m.type === "bent" || m.type === "figure");

test("with «Measure», a tap is told where it is, and nothing is drawn", () => {
  const page = runPage();
  page.send(canvasIn("measure"));
  // On the figure's line too: the ruler, not the figure.
  page.down(200, 300);
  page.up();
  const [tap] = taps(page.told());
  expect(tap.lngLat[0]).toBeCloseTo(11);
  expect(tap.lngLat[1]).toBeCloseTo(46);
  expect(tap.metresPerPx).toBeGreaterThan(0);
  expect(onFigure(page.told())).toEqual([]);
});

test("with «Measure», a finger dragged moves the map and is no tap", () => {
  const page = runPage();
  page.send(canvasIn("measure"));
  page.down(200, 300);
  page.to(150, 300);
  page.up();
  expect(taps(page.told())).toEqual([]);
  expect(page.view.lng).toBeCloseTo(11.005);
  expect(onFigure(page.told())).toEqual([]);
});

test("with «Draw», a tap is no end of a ruler", () => {
  const page = runPage();
  page.send(canvasIn("draw"));
  page.down(100, 100);
  page.up();
  expect(taps(page.told())).toEqual([]);
});

test("one end a dot; two, the dashed line with the distance written", () => {
  const page = runPage();
  page.send(canvasIn("measure"));
  page.send(setRuler({ points: [[46, 11]], label: null }));
  expect(page.ruler()).toEqual([
    {
      type: "Feature",
      properties: {},
      geometry: { type: "Point", coordinates: [11, 46] },
    },
  ]);
  page.send(
    setRuler({
      points: [
        [46, 11],
        [46.01, 11],
      ],
      label: "1.1 km",
    }),
  );
  const line = page.ruler().find((f) => f.geometry.type === "LineString");
  expect(line).toEqual({
    type: "Feature",
    properties: { label: "1.1 km" },
    geometry: {
      type: "LineString",
      coordinates: [
        [11, 46],
        [11, 46.01],
      ],
    },
  });
  expect(page.ruler().filter((f) => f.geometry.type === "Point")).toHaveLength(2);
  // The line dashed, the words its label along it.
  const dashed = page.layers.find((layer) => layer.id === "ruler-line");
  expect(dashed?.paint?.["line-dasharray"]).toBeDefined();
  const words = page.layers.find((layer) => layer.id === "ruler-label");
  expect(words?.layout).toMatchObject({
    "symbol-placement": "line-center",
    "text-field": ["get", "label"],
  });
});

test("none takes the ruler away, and so does the figure going", () => {
  const page = runPage();
  page.send(canvasIn("measure"));
  page.send(setRuler({ points: [[46, 11]], label: null }));
  page.send(setRuler(null));
  expect(page.ruler()).toEqual([]);
  page.send(setRuler({ points: [[46, 11]], label: null }));
  page.send(clearCanvas());
  expect(page.ruler()).toEqual([]);
});
