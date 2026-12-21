/**
 * The guide of «Draw on the map» on the map page (TASK-347 part E3): a
 * photo under the figure, see-through. While it is being placed one finger
 * drags it and two size it, told back as `guide`; else the fingers do what
 * they did. It goes with the figure.
 */
import vm from "node:vm";

import { buildMapPage, CANVAS_ZOOM, GUIDE_GROW } from "./mapPage";
import {
  type FromPage,
  parsePageMessage,
  setCanvas,
  setGuide,
  clearCanvas,
  type ToPage,
} from "./messages";

type Touch = { clientX: number; clientY: number };
type Listener = (event: { touches: Touch[]; timeStamp: number }) => void;
type ImageSpec = { type?: string; url?: string; coordinates?: number[][] };

const WIDTH = 400;
const HEIGHT = 600;
/** Pixels per degree at CANVAS_ZOOM, north up, the same both ways. */
const PX_PER_DEG = 10_000;

function runPage() {
  const listeners = new Map<string, Listener[]>();
  const sources = new Map<string, ImageSpec>();
  const layers: { id: string; before?: string; opacity?: unknown }[] = [];
  const paints: Record<string, unknown> = {};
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
    addSource(name: string, source: ImageSpec & { data?: unknown }) {
      sources.set(name, { ...source });
    }
    removeSource(name: string) {
      sources.delete(name);
    }
    addLayer(layer: { id: string; paint?: Record<string, unknown> }, before?: string) {
      layers.push({ id: layer.id, before, opacity: layer.paint?.["raster-opacity"] });
    }
    removeLayer(id: string) {
      const i = layers.findIndex((layer) => layer.id === id);
      if (i >= 0) {
        layers.splice(i, 1);
      }
    }
    getLayer(id: string) {
      return id === "canvas" || layers.some((layer) => layer.id === id)
        ? { id }
        : undefined;
    }
    setPaintProperty(layer: string, name: string, value: unknown) {
      paints[`${layer} ${name}`] = value;
    }
    getSource(name: string) {
      const spec = sources.get(name);
      if (!spec) {
        return undefined;
      }
      return {
        setData() {},
        setCoordinates(coordinates: number[][]) {
          spec.coordinates = coordinates;
        },
        updateImage(next: { url: string; coordinates: number[][] }) {
          spec.url = next.url;
          spec.coordinates = next.coordinates;
        },
      };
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
    ReactNativeWebView: { postMessage: (data: string) => posted.push(data) },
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
    sources,
    layers,
    paints,
    send: (message: ToPage) => page.receive(JSON.parse(JSON.stringify(message))),
    told: () =>
      posted
        .map((data) => parsePageMessage(data))
        .filter((message): message is FromPage => message !== null),
    down: (...xy: number[]) => fire("touchstart", at(...xy)),
    to: (...xy: number[]) => fire("touchmove", at(...xy)),
    up: (...left: number[]) => fire("touchend", at(...left)),
  };
}

const PHOTO = "data:image/jpeg;base64,AAAA";
/** A photo 0.01° wide and high round the middle of the map: on the screen,
 * from (150, 250) to (250, 350). Top left, top right, bottom right, bottom
 * left, as [lat, lon]. */
const CORNERS: [number, number][] = [
  [46.005, 10.995],
  [46.005, 11.005],
  [45.995, 11.005],
  [45.995, 10.995],
];

function drawing() {
  return setCanvas({
    mode: "draw",
    lines: [],
    links: [],
    bendable: [],
    marks: [],
    centre: null,
    shrink: 1,
    grow: 1,
    frame: false,
  });
}

function guide(adjusting: boolean, opacity = 0.5, url = PHOTO) {
  return setGuide({ url, corners: CORNERS, opacity, adjusting });
}

const guideMoves = (told: FromPage[]) =>
  told.filter((m): m is Extract<FromPage, { type: "guide" }> => m.type === "guide");
const drawnLines = (told: FromPage[]) => told.filter((m) => m.type === "drawn");

test("the photo lies under the figure, see-through, at its corners", () => {
  const page = runPage();
  page.send(drawing());
  page.send(guide(false));
  expect(page.sources.get("guide")).toEqual({
    type: "image",
    url: PHOTO,
    coordinates: [
      [10.995, 46.005],
      [11.005, 46.005],
      [11.005, 45.995],
      [10.995, 45.995],
    ],
  });
  expect(page.layers).toContainEqual({ id: "guide", before: "canvas", opacity: 0.5 });
});

test("told again, the photo shows more or less, and a new one replaces it", () => {
  const page = runPage();
  page.send(drawing());
  page.send(guide(false));
  page.send(guide(false, 0.75));
  expect(page.paints["guide raster-opacity"]).toBe(0.75);
  page.send(guide(false, 0.75, "data:image/jpeg;base64,BBBB"));
  expect(page.sources.get("guide")?.url).toBe("data:image/jpeg;base64,BBBB");
  expect(page.layers.filter((layer) => layer.id === "guide")).toHaveLength(1);
});

test("while it is placed, one finger on the photo drags it, told when lifted", () => {
  const page = runPage();
  page.send(drawing());
  page.send(guide(true));
  page.down(200, 300);
  page.to(250, 250);
  // Drawn where the finger is while it moves.
  expect(page.sources.get("guide")?.coordinates?.[0]).toEqual([
    expect.closeTo(11),
    expect.closeTo(46.01),
  ]);
  expect(guideMoves(page.told())).toEqual([]);
  page.up();
  const [moved] = guideMoves(page.told());
  expect(moved.by[0]).toBeCloseTo(0.005);
  expect(moved.by[1]).toBeCloseTo(0.005);
  expect(moved.factor).toBe(1);
  // Nothing was drawn, and the map stayed.
  expect(drawnLines(page.told())).toEqual([]);
  expect(page.view).toMatchObject({ lng: 11, lat: 46 });
});

test("while it is placed, two fingers on the photo size it", () => {
  const page = runPage();
  page.send(drawing());
  page.send(guide(true));
  page.down(180, 300, 220, 300);
  page.to(160, 300, 240, 300);
  page.up();
  const [sized] = guideMoves(page.told());
  expect(sized.factor).toBeCloseTo(2);
  expect(sized.by).toEqual([0, 0]);
  expect(page.view.zoom).toBe(CANVAS_ZOOM);
});

test("two fingers grow it at most so much in one go", () => {
  const page = runPage();
  page.send(drawing());
  page.send(guide(true));
  page.down(199, 300, 201, 300);
  page.to(0, 300, 400, 300);
  page.up();
  expect(guideMoves(page.told())[0].factor).toBe(GUIDE_GROW);
});

test("while it is placed, a finger off the photo moves the map", () => {
  const page = runPage();
  page.send(drawing());
  page.send(guide(true));
  page.down(50, 50);
  page.to(60, 50);
  page.up();
  expect(page.view.lng).toBeCloseTo(11 - 10 / PX_PER_DEG);
  expect(guideMoves(page.told())).toEqual([]);
  expect(drawnLines(page.told())).toEqual([]);
});

test("placed, the fingers draw over it again", () => {
  const page = runPage();
  page.send(drawing());
  page.send(guide(false));
  page.down(190, 290);
  page.to(200, 300);
  page.to(210, 310);
  page.to(220, 320);
  page.up();
  expect(drawnLines(page.told())).toHaveLength(1);
  expect(guideMoves(page.told())).toEqual([]);
});

test("a tap on the photo while it is placed tells nothing", () => {
  const page = runPage();
  page.send(drawing());
  page.send(guide(true));
  page.down(200, 300);
  page.up();
  expect(page.told().filter((m) => m.type === "guide" || m.type === "drawn")).toEqual(
    [],
  );
});

test("none takes the photo away, and so does the end of the figure", () => {
  const page = runPage();
  page.send(drawing());
  page.send(guide(false));
  page.send(setGuide(null));
  expect(page.sources.has("guide")).toBe(false);
  expect(page.layers.some((layer) => layer.id === "guide")).toBe(false);
  page.send(guide(false));
  page.send(clearCanvas());
  expect(page.sources.has("guide")).toBe(false);
});
