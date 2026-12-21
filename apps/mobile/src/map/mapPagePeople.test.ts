/**
 * The map page's script run against a stand-in for MapLibre (TASK-612 part
 * B): who was there at a group outing, each one's line in its own colour
 * over the planned route; the map framed on them; none clears them.
 */
import vm from "node:vm";

import type { LatLon } from "@shaperoute/shared-types";

import { buildMapPage, PERSON_FACE_CLASS, PERSON_FACE_SIZE } from "./mapPage";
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
  // The faces at the ends of the lines: what each marker holds, and where.
  type Element = {
    className: string;
    style: Record<string, string>;
    textContent: string;
    src?: string;
    children: Element[];
    appendChild: (child: Element) => void;
  };
  const markers: {
    element: Element;
    offset: number[];
    at: number[] | null;
    shown: boolean;
  }[] = [];
  const document = {
    createElement(): Element {
      const element: Element = {
        className: "",
        style: {},
        textContent: "",
        children: [],
        appendChild: (child) => element.children.push(child),
      };
      return element;
    },
  };
  class Marker {
    one: (typeof markers)[number];
    constructor({ element, offset }: { element: Element; offset: number[] }) {
      this.one = { element, offset, at: null, shown: false };
      markers.push(this.one);
    }
    setLngLat(at: number[]) {
      this.one.at = at;
      return this;
    }
    addTo() {
      this.one.shown = true;
      return this;
    }
    remove() {
      this.one.shown = false;
    }
  }
  const context: Record<string, unknown> = {
    document,
    maplibregl: {
      Map: Map_,
      LngLatBounds: Bounds,
      AttributionControl: class {},
      Marker,
    },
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
    /** The faces on the map now. */
    faces: () => markers.filter((one) => one.shown),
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

test("each line ends in its face: the photo, or the initial, ringed in its colour", () => {
  const page = runPage();
  page.send(
    showPeople([
      {
        line: ANNA,
        colour: "#111111",
        face: { photo: "data:image/jpeg;base64,AAAA", initial: "A" },
      },
      { line: LUCA, colour: "#222222", face: { photo: null, initial: "L" } },
    ]),
  );
  const faces = page.faces();
  expect(faces.map((one) => one.at)).toEqual([
    lngLat(ANNA).at(-1),
    lngLat(LUCA).at(-1),
  ]);
  expect(faces.map((one) => one.element.className)).toEqual([
    PERSON_FACE_CLASS,
    PERSON_FACE_CLASS,
  ]);
  expect(faces.map((one) => one.element.style.borderColor)).toEqual([
    "#111111",
    "#222222",
  ]);
  expect(faces[0].element.children.map((one) => one.src)).toEqual([
    "data:image/jpeg;base64,AAAA",
  ]);
  expect(faces[1].element.children).toEqual([]);
  expect(faces[1].element.textContent).toBe("L");
});

test("the faces go with the lines, and a line without one has none", () => {
  const page = runPage();
  page.send(
    showPeople([
      { line: ANNA, colour: "#111111", face: { photo: null, initial: "A" } },
    ]),
  );
  expect(page.faces()).toHaveLength(1);
  page.send(showPeople([{ line: LUCA, colour: "#222222" }]));
  expect(page.faces()).toHaveLength(0);
  page.send(showPeople([]));
  expect(page.faces()).toHaveLength(0);
});

test("only a picture the app read goes to the page, and one letter", () => {
  const message = showPeople([
    {
      line: ANNA,
      colour: "#111111",
      face: { photo: "https://example.org/anna.jpg", initial: "Anna" },
    },
  ]);
  expect(message).toMatchObject({
    lines: [{ face: { photo: null, initial: "A" } }],
  });
});

test("faces of lines that end in the same place go side by side there", () => {
  const page = runPage();
  const near: LatLon[] = [ANNA[0], [46.0104, 11.2892]];
  page.send(
    showPeople([
      { line: ANNA, colour: "#111111", face: { photo: null, initial: "A" } },
      { line: near, colour: "#222222", face: { photo: null, initial: "B" } },
      { line: LUCA, colour: "#333333", face: { photo: null, initial: "L" } },
    ]),
  );
  const faces = page.faces();
  expect(faces.map((one) => one.element.textContent)).toEqual(["A", "B", "L"]);
  expect(faces[0].at).toEqual(faces[1].at);
  expect(faces.map((one) => one.offset)).toEqual([
    [-(PERSON_FACE_SIZE + 2) / 2, 0],
    [(PERSON_FACE_SIZE + 2) / 2, 0],
    [0, 0],
  ]);
});
