/**
 * The map page's script run against a stand-in for MapLibre (TASK-443): a
 * route is framed whole, under the status bar, clear of the buttons over
 * the map and over the attribution, and framed again when the map's view
 * changes its size, as when the card under it grows.
 */
import vm from "node:vm";

import type { LatLon } from "@shaperoute/shared-types";

import { mapCover } from "./mapCover";
import {
  ATTRIBUTION_PX,
  buildMapPage,
  FOLLOW_ZOOM,
  FRAME_GAP_PX,
  FRAME_PADDING_PX,
} from "./mapPage";
import {
  follow,
  setCover,
  setKind,
  showGhost,
  showRoute,
  type ToPage,
  turn,
} from "./messages";

type Pair = [number, number];
type Padding = { top: number; bottom: number; left: number; right: number };
type Ease = {
  zoom?: number;
  bearing?: number;
  center?: Pair;
  offset?: [number, number];
  duration?: number;
};
type Fit = {
  points: Pair[];
  padding: number | Padding;
  bearing?: number;
  pitch?: number;
  animate?: boolean;
};
type Handler = (event?: { originalEvent?: unknown }) => void;

/** A place in the pixels of the world at zoom 0, 512 to the tile. */
function world([lng, lat]: Pair): Pair {
  const y = Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  return [((lng + 180) / 360) * 512, (0.5 - y / (2 * Math.PI)) * 512];
}

function place([x, y]: Pair): { lng: number; lat: number } {
  const lat =
    (2 * Math.atan(Math.exp((0.5 - y / 512) * 2 * Math.PI)) - Math.PI / 2) *
    (180 / Math.PI);
  return { lng: (x / 512) * 360 - 180, lat };
}

/** The page's own scripts, the ones with no `src`, run in order, on a map
 * of `size` that fits bounds north up as MapLibre does. */
function runPage(size = { width: 402, height: 335 }) {
  const fits: Fit[] = [];
  const eases: Ease[] = [];
  const handlers = new Map<string, Handler[]>();
  const sources = new Map<string, unknown>();
  class Bounds {
    points: Pair[] = [];
    extend(point: Pair | { lng: number; lat: number }) {
      this.points.push(Array.isArray(point) ? point : [point.lng, point.lat]);
      return this;
    }
  }
  class Map_ {
    dragPan = { enable() {}, disable() {} };
    doubleClickZoom = { enable() {}, disable() {} };
    addControl() {}
    on(event: string, then: Handler) {
      handlers.set(event, [...(handlers.get(event) ?? []), then]);
    }
    once(event: string, then: () => void) {
      if (event === "style.load") {
        then();
      }
    }
    addSource(name: string, source: { data: unknown }) {
      sources.set(name, source.data);
    }
    addLayer() {}
    getLayer() {
      return undefined;
    }
    getSource(name: string) {
      return sources.has(name)
        ? { setData: (data: unknown) => sources.set(name, data) }
        : undefined;
    }
    setFeatureState() {}
    setLayoutProperty() {}
    setTerrain() {}
    easeTo(options: Ease) {
      eases.push(options);
    }
    flyTo() {}
    getCanvasContainer() {
      return { style: {}, addEventListener() {} };
    }
    getContainer() {
      return { clientWidth: size.width, clientHeight: size.height };
    }
    /** North up: the box in the room the padding leaves, in its middle. */
    cameraForBounds(bounds: Bounds, options: { padding: Padding; bearing: number }) {
      const at = bounds.points.map(world);
      const xs = at.map(([x]) => x);
      const ys = at.map(([, y]) => y);
      const { top, bottom, left, right } = options.padding;
      const scale = Math.min(
        (size.width - left - right) / (Math.max(...xs) - Math.min(...xs)),
        (size.height - top - bottom) / (Math.max(...ys) - Math.min(...ys)),
      );
      return {
        center: place([
          (Math.max(...xs) + Math.min(...xs)) / 2 - (left - right) / 2 / scale,
          (Math.max(...ys) + Math.min(...ys)) / 2 - (top - bottom) / 2 / scale,
        ]),
        zoom: Math.log2(scale),
        bearing: options.bearing,
      };
    }
    fitBounds(bounds: Bounds, options: Omit<Fit, "points">) {
      fits.push({ ...options, points: bounds.points.slice() });
    }
  }
  class Marker {
    setLngLat() {
      return this;
    }
    addTo() {
      return this;
    }
    remove() {}
    getLngLat() {
      return { lng: 11.1211, lat: 46.0679 };
    }
  }
  const context: Record<string, unknown> = {
    maplibregl: {
      Map: Map_,
      LngLatBounds: Bounds,
      Marker,
      AttributionControl: class {},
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
    size,
    fits,
    eases,
    /** The last framing asked of the map. */
    last: () => fits[fits.length - 1],
    // Through JSON, as injectJavaScript delivers it.
    send: (message: ToPage) => page.receive(JSON.parse(JSON.stringify(message))),
    fire: (event: string, with_?: { originalEvent?: unknown }) =>
      (handlers.get(event) ?? []).forEach((then) => then(with_)),
    held: (name: string) => sources.get(name),
  };
}

const TOP = 62;
/** An iPhone 17: the way back and the map's kind under the Dynamic Island. */
const COVER = mapCover({
  insetTop: TOP,
  width: 402,
  bannerHeight: null,
  compass: false,
});
const WITH_ARROW = mapCover({
  insetTop: TOP,
  width: 402,
  bannerHeight: null,
  compass: true,
});
const ROW = COVER.buttons[0].y + COVER.buttons[0].height;
const ARROW = WITH_ARROW.buttons[2].y + WITH_ARROW.buttons[2].height;

/** Under `top`, over the attribution, the gap to spare all around. */
function room(top: number): Padding {
  return {
    top: top + FRAME_GAP_PX,
    bottom: ATTRIBUTION_PX + FRAME_GAP_PX,
    left: FRAME_GAP_PX,
    right: FRAME_GAP_PX,
  };
}

/** A box around Piazza del Duomo, Trento, `wide` degrees of longitude by
 * `high` of latitude: its corners are a route's farthest points. */
function box(wide: number, high: number): LatLon[] {
  const [lat, lon] = [46.0679, 11.1211];
  return [
    [lat + high / 2, lon - wide / 2],
    [lat + high / 2, lon + wide / 2],
    [lat - high / 2, lon + wide / 2],
    [lat - high / 2, lon - wide / 2],
    [lat + high / 2, lon - wide / 2],
  ];
}
/** As high as wide on the map, as a heart is: its corners far from the
 * buttons in the corners of the map. */
const SQUARE = box(0.012, 0.0083);
/** Twice as wide as high: as wide as the map, its corners under the buttons. */
const WIDE = box(0.02, 0.0069);

test("a page told nothing frames as it always did", () => {
  const page = runPage();
  page.send(showRoute(SQUARE, null));
  expect(page.fits).toHaveLength(1);
  expect(page.last().padding).toBe(FRAME_PADDING_PX);
  expect(FRAME_PADDING_PX).toBe(40);
});

test("told, the route is under the status bar and over the attribution", () => {
  const page = runPage();
  page.send(setCover(COVER));
  page.send(showRoute(SQUARE, null));
  expect(page.last().padding).toEqual(room(TOP));
  // The whole route is what is framed.
  expect(page.last().points).toEqual(
    expect.arrayContaining(SQUARE.map(([lat, lon]) => [lon, lat])),
  );
});

test("a route that would pass under a button is framed under the buttons", () => {
  const page = runPage();
  page.send(setCover(COVER));
  page.send(showRoute(WIDE, null));
  expect(page.last().padding).toEqual(room(ROW));
});

test("with the north arrow under them: under that too, if the route reaches it", () => {
  const page = runPage();
  page.send(setCover(WITH_ARROW));
  page.send(showRoute(WIDE, null));
  expect(page.last().padding).toEqual(room(ARROW));
  // A route clear of every button stays as large as it gets.
  page.send(showRoute(SQUARE, null));
  expect(page.last().padding).toEqual(room(TOP));
});

test("each route chosen is framed anew: A, then B, then A again", () => {
  const page = runPage();
  page.send(setCover(COVER));
  page.send(showRoute(SQUARE, null));
  page.send(showRoute(WIDE, null));
  page.send(showRoute(SQUARE, null));
  expect(page.fits.map((fit) => fit.padding)).toEqual([
    room(TOP),
    room(ROW),
    room(TOP),
  ]);
});

test("the card under the map grows: the route is framed again, at once", () => {
  const page = runPage();
  page.send(setCover(COVER));
  page.send(showRoute(SQUARE, null));
  expect(page.last().animate).toBeUndefined();
  page.size.height = 250;
  page.fire("resize");
  expect(page.fits).toHaveLength(2);
  expect(page.last()).toMatchObject({ padding: room(TOP), animate: false, bearing: 0 });
  expect(page.last().points).toEqual(page.fits[0].points);
});

test("a map the user moved stays where it was left when its size changes", () => {
  const page = runPage();
  page.send(setCover(COVER));
  page.send(showRoute(SQUARE, null));
  page.fire("movestart", { originalEvent: {} });
  page.fire("resize");
  expect(page.fits).toHaveLength(1);
  // The next route is framed all the same.
  page.send(showRoute(WIDE, null));
  page.fire("resize");
  expect(page.fits).toHaveLength(3);
});

test("following the runner, a new size does not take the map off them", () => {
  const page = runPage();
  page.send(setCover(COVER));
  page.send(showRoute(SQUARE, null));
  page.send(follow([46.0679, 11.1211]));
  page.fire("resize");
  expect(page.fits).toHaveLength(1);
});

test("told what lies over it while framed, the map frames its route again", () => {
  const page = runPage();
  page.send(showRoute(SQUARE, null));
  page.send(setCover(COVER));
  expect(page.fits.map((fit) => fit.padding)).toEqual([FRAME_PADDING_PX, room(TOP)]);
  page.send(setCover(null));
  expect(page.last().padding).toBe(FRAME_PADDING_PX);
  // With no route there is nothing to frame.
  const empty = runPage();
  empty.send(setCover(COVER));
  expect(empty.fits).toHaveLength(0);
});

test("the leaning map is framed under every button, unmeasured", () => {
  const page = runPage();
  page.send(setCover(WITH_ARROW));
  page.send(showRoute(SQUARE, null));
  page.send(setKind("3d"));
  expect(page.last().padding).toEqual(room(ARROW));
  expect(page.last().pitch).toBeGreaterThan(0);
});

test("a map too low for a route under its buttons keeps it under the status bar", () => {
  const page = runPage({ width: 402, height: 190 });
  page.send(setCover(WITH_ARROW));
  page.send(showRoute(WIDE, null));
  expect(page.last().padding).toEqual(room(TOP));
});

test("a turned route is framed turned, with the same room", () => {
  const page = runPage();
  page.send(setCover(COVER));
  page.send(showRoute(SQUARE, null, null, null, 30));
  expect(page.last().bearing).toBe(30);
  expect(page.last().padding).toMatchObject({ bottom: ATTRIBUTION_PX + FRAME_GAP_PX });
});

/** The shape asked for, a little larger than its route (TASK-442). */
const PLACED: LatLon[][] = [box(0.013, 0.009)];

test("the shape under the route is framed with it, and stays where it is", () => {
  const page = runPage();
  page.send(setCover(COVER));
  page.send(showGhost(PLACED));
  page.send(showRoute(SQUARE, null));
  expect(page.last().points).toEqual(
    expect.arrayContaining(PLACED[0].map(([lat, lon]) => [lon, lat])),
  );
  // Framing moves the map, not what is drawn on it: the shape is told to
  // the map in the places the search gave, and no framing changes them.
  const drawn = page.held("ghost");
  page.size.height = 250;
  page.fire("resize");
  page.send(setCover(WITH_ARROW));
  expect(page.fits).toHaveLength(3);
  expect(page.held("ghost")).toBe(drawn);
  expect(drawn).toMatchObject({
    geometry: {
      type: "MultiLineString",
      coordinates: PLACED.map((line) => line.map(([lat, lon]) => [lon, lat])),
    },
  });
});

test("a shape taken away is no longer framed", () => {
  const page = runPage();
  page.send(showGhost(PLACED));
  page.send(showGhost([]));
  page.send(showRoute(SQUARE, null));
  expect(page.last().points).toHaveLength(SQUARE.length);
});

describe("with a column of buttons on the right", () => {
  const FOUR = mapCover({
    insetTop: TOP,
    width: 402,
    bannerHeight: null,
    compass: false,
    columnHeight: 4 * 44 + 3 * 8,
  });
  const beside = (top: number): Padding => ({
    ...room(top),
    right: (FOUR.side ?? 0) + FRAME_GAP_PX,
  });
  /** The points framed last, in the pixels of the map, north up. */
  function shown(page: ReturnType<typeof runPage>) {
    const { padding, points } = page.last();
    const { top, bottom, left, right } = padding as Padding;
    const xy = points.map(([lon, lat]) => [lon, -lat * 1.4414]);
    const xs = xy.map(([x]) => x);
    const ys = xy.map(([, y]) => y);
    const wide = Math.max(...xs) - Math.min(...xs);
    const high = Math.max(...ys) - Math.min(...ys);
    const scale = Math.min(
      (page.size.width - left - right) / wide,
      (page.size.height - top - bottom) / high,
    );
    const x0 = left + (page.size.width - left - right - wide * scale) / 2;
    const y0 = top + (page.size.height - top - bottom - high * scale) / 2;
    return xy.map(([x, y]) => [
      x0 + (x - Math.min(...xs)) * scale,
      y0 + (y - Math.min(...ys)) * scale,
    ]);
  }

  test("a route as wide as high is beside it, not under it", () => {
    const page = runPage({ width: 402, height: 520 });
    page.send(setCover(FOUR));
    page.send(showRoute(SQUARE, null));
    expect(page.last().padding).toEqual(beside(TOP));
    // On a low map it is clear of them already, in the middle.
    const low = runPage();
    low.send(setCover(FOUR));
    low.send(showRoute(SQUARE, null));
    expect(low.last().padding).toEqual(room(TOP));
  });

  test("a route twice as wide as high is under it, where it is larger", () => {
    const page = runPage({ width: 402, height: 520 });
    page.send(setCover(FOUR));
    page.send(showRoute(WIDE, null));
    const { y, height } = FOUR.buttons[1];
    expect(page.last().padding).toEqual(room(y + height));
  });

  test("no point of a route is under a button, whatever its shape", () => {
    const lines = [SQUARE, WIDE, box(0.004, 0.0083), box(0.02, 0.002)];
    const sizes = [335, 420, 520, 640].map((height) => ({ width: 402, height }));
    for (const [line, size] of lines.flatMap((one) =>
      sizes.map((of) => [one, of] as const),
    )) {
      const page = runPage({ ...size });
      page.send(setCover(FOUR));
      page.send(showRoute(line, null));
      for (const [x, y] of shown(page)) {
        for (const button of FOUR.buttons) {
          expect(
            x > button.x &&
              x < button.x + button.width &&
              y > button.y &&
              y < button.y + button.height,
          ).toBe(false);
        }
      }
    }
  });
});

describe("the runner followed", () => {
  const RUN = mapCover({ insetTop: TOP, width: 402, bannerHeight: 82, compass: false });
  const BANNER = RUN.buttons[0].y + RUN.buttons[0].height;
  const HERE: LatLon = [46.0679, 11.1211];

  test("is in the middle of the map while the banner is well over it", () => {
    const page = runPage({ width: 402, height: 520 });
    page.send(setCover(RUN));
    page.send(follow(HERE));
    expect(page.eases[page.eases.length - 1].offset).toBeUndefined();
  });

  test("comes out from under the banner when a pause makes the map low", () => {
    const page = runPage({ width: 402, height: 520 });
    page.send(setCover(RUN));
    page.send(follow(HERE));
    const told = page.eases.length;
    page.size.height = 306;
    page.fire("resize");
    // Standing still, no fix comes: moved at once.
    expect(page.eases).toHaveLength(told + 1);
    const { center, offset, zoom, bearing } = page.eases[told];
    expect(center).toEqual([11.1211, 46.0679]);
    // The whole camera of the runner: the resize may come while the map is
    // still zooming in on the start, and takes the place of that move.
    expect(zoom).toBe(FOLLOW_ZOOM);
    expect(bearing).toBe(0);
    const y = page.size.height / 2 + (offset?.[1] ?? 0);
    expect(y).toBeGreaterThan(BANNER + 24);
    expect(y).toBeLessThan(page.size.height - ATTRIBUTION_PX - 24);
    // Turned there, around the runner and not around the middle.
    page.send(turn(40));
    expect(page.eases[page.eases.length - 1]).toMatchObject({
      center: [11.1211, 46.0679],
      bearing: 40,
      offset,
    });
    // The run goes on, the map high again: back in the middle.
    page.size.height = 520;
    page.fire("resize");
    expect(page.eases[page.eases.length - 1].offset).toEqual([0, 0]);
  });
});
