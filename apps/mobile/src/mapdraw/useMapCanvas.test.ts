import type { ImageOutline, LatLon } from "@shaperoute/shared-types";
import { act, renderHook } from "@testing-library/react-native";

import { requestImageOutline } from "../api/imageOutlines";
import { isImageRequest } from "../api/routes";
import { metresBetween } from "../map/coordinates";
import { trackInPlace } from "../route/figureLines";
import type { Picked } from "../route/pickImage";
import { SAMPLE_PICTURES } from "../route/samplePictures";
import { lookOf, placedLines, placedStart } from "./figure";
import { fromPlane } from "./plane";
import { type MapCanvasOptions, useMapCanvas } from "./useMapCanvas";

jest.mock("../api/imageOutlines", () => ({ requestImageOutline: jest.fn() }));

const TRENTO: LatLon = [46.0671, 11.1214];
const MIDDLE: LatLon = [46.07, 11.13];
const LIMITS: [number, number] = [1000, 21_000];
/** Metres a pixel of the map is, as the page tells it: a finger reaches
 * 48 m, the eraser 28 m. */
const PX_M = 2;

function setUp(options: Partial<MapCanvasOptions> = {}) {
  return renderHook(
    (later: Partial<MapCanvasOptions>) =>
      useMapCanvas({
        apiUrl: "http://api.test",
        penUp: true,
        activity: "running",
        limitsM: LIMITS,
        distanceM: 5000,
        start: TRENTO,
        ...options,
        ...later,
      }),
    { initialProps: {} },
  );
}

/** A round line about `radius` metres wide around `centre`. */
function roundLine(radius: number, centre: LatLon = MIDDLE): LatLon[] {
  return Array.from({ length: 120 }, (_, i) => {
    const a = (2 * Math.PI * 0.97 * i) / 119;
    return fromPlane(centre, [radius * Math.cos(a), radius * Math.sin(a)]);
  });
}

test("a tile puts the shape in the middle of the map, as long as «Draw» asks", async () => {
  const { result } = await setUp();
  expect(result.current.placed).toBeNull();
  expect(result.current.request).toBeNull();
  expect(result.current.canUndo).toBe(false);
  const framing = result.current.canvas.framing;

  await act(async () => result.current.onCanvas({ type: "centre", point: MIDDLE }));
  await act(async () => result.current.pick("heart"));
  const placed = result.current.placed;
  expect(placed?.centre).toEqual(MIDDLE);
  expect(result.current.distanceM).toBeCloseTo(5000);
  // Framed on it, and moving it is what comes next.
  expect(result.current.canvas.framing).toBe(framing + 1);
  expect(result.current.mode).toBe("move");
  expect(result.current.canvas.lines).toHaveLength(1);
  expect(result.current.request).toMatchObject({ shape: "heart", distance_m: 5000 });
});

test("without a word from the map the shape goes on the start", async () => {
  const { result } = await setUp();
  await act(async () => result.current.pick("star"));
  expect(result.current.placed?.centre).toEqual(TRENTO);
});

test("another tile changes the figure where it is, as big; «Undo» takes it back", async () => {
  const { result } = await setUp();
  await act(async () => result.current.pick("heart"));
  const first = result.current.placed;
  // Moved and sized by the fingers: kept, a step of «Undo» (TASK-347 E5).
  await act(async () =>
    result.current.onCanvas({
      type: "figure",
      centre: MIDDLE,
      factor: 1.5,
      done: true,
    }),
  );
  const heart = result.current.placed;
  expect(result.current.distanceM).toBeCloseTo(7500);
  await act(async () => result.current.pick("star"));
  const star = result.current.placed;
  expect(star?.figure).toEqual({ kind: "shape", shape: "star" });
  expect(star?.centre).toEqual(heart?.centre);
  expect(star?.unitM).toBe(heart?.unitM);
  // The star is longer for its size: its distance follows.
  expect(result.current.distanceM).toBeCloseTo(
    (7500 / lookOf(heart!.figure).length) * lookOf(star!.figure).length,
  );

  await act(async () => result.current.undo());
  expect(result.current.placed).toEqual(heart);
  await act(async () => result.current.undo());
  expect(result.current.placed).toEqual(first);
  await act(async () => result.current.undo());
  expect(result.current.placed).toBeNull();
  expect(result.current.canUndo).toBe(false);
});

test("two fingers sizing the figure: the distance follows, the figure is kept at the end", async () => {
  const { result } = await setUp();
  await act(async () => result.current.pick("heart"));
  const before = result.current.placed;
  await act(async () =>
    result.current.onCanvas({ type: "figure", centre: MIDDLE, factor: 2, done: false }),
  );
  expect(result.current.distanceM).toBeCloseTo(10_000);
  expect(result.current.placed).toBe(before);
  await act(async () =>
    result.current.onCanvas({ type: "figure", centre: MIDDLE, factor: 2, done: true }),
  );
  expect(result.current.distanceM).toBeCloseTo(10_000);
  expect(result.current.placed?.centre).toEqual(MIDDLE);
  // The room left to grow, for the page: up to 21 km.
  expect(result.current.canvas.grow).toBeCloseTo(2.1);
  expect(result.current.canvas.shrink).toBeCloseTo(0.1);
  // Beyond the distances it grows no more.
  await act(async () =>
    result.current.onCanvas({ type: "figure", centre: MIDDLE, factor: 5, done: true }),
  );
  expect(result.current.distanceM).toBeCloseTo(21_000);
});

test("with «Draw» a line is the figure, the next one a detail; «Undo» one at a time", async () => {
  const { result } = await setUp();
  expect(result.current.mode).toBe("draw");
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line: roundLine(800), metresPerPx: PX_M }),
  );
  const drawing = result.current.placed;
  expect(drawing?.figure.kind).toBe("drawing");
  expect(metresBetween(drawing!.centre, MIDDLE)).toBeLessThan(30);
  expect(isImageRequest(result.current.request!)).toBe(true);
  const answered = result.current.canvas;

  await act(async () =>
    result.current.onCanvas({
      type: "drawn",
      metresPerPx: PX_M,
      line: [
        fromPlane(MIDDLE, [0, 0]),
        fromPlane(MIDDLE, [0, -400]),
        fromPlane(MIDDLE, [0, -780]),
      ],
    }),
  );
  const withDetail = result.current.placed;
  expect(
    withDetail?.figure.kind === "drawing" && withDetail.figure.details,
  ).toHaveLength(1);
  // A new canvas for the page: the line drawn is cleared.
  expect(result.current.canvas).not.toBe(answered);

  await act(async () => result.current.undo());
  expect(result.current.placed?.figure).toEqual(drawing?.figure);
  await act(async () => result.current.undo());
  expect(result.current.placed).toBeNull();
});

test("a line drawn over a shape takes its place; «Undo» brings the shape back", async () => {
  const { result } = await setUp();
  await act(async () => result.current.pick("heart"));
  const heart = result.current.placed;
  await act(async () => result.current.setMode("draw"));
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line: roundLine(500), metresPerPx: PX_M }),
  );
  expect(result.current.placed?.figure.kind).toBe("drawing");
  await act(async () => result.current.undo());
  expect(result.current.placed).toEqual(heart);
});

test("a line that crosses itself and ends far from its start stays as drawn; with «Move» lines are nobody's", async () => {
  const { result } = await setUp();
  const zigzag = [
    [0, 0],
    [1000, 1000],
    [1000, 0],
    [0, 1000],
    [-1000, 0],
    [-1000, 1000],
  ].map((p) => fromPlane(MIDDLE, p as [number, number]));
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line: zigzag, metresPerPx: PX_M }),
  );
  expect(result.current.problem).toBeNull();
  const figure = result.current.placed?.figure;
  if (figure?.kind !== "drawing") throw new Error("no drawing");
  // An open line (TASK-331): one detail, its six corners, run there and back.
  expect(figure.details).toHaveLength(1);
  expect(figure.details[0]).toHaveLength(6);
  expect(result.current.distanceM).toBeGreaterThan(2 * 6000);
  const drawn = result.current.placed;
  await act(async () => result.current.setMode("move"));
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line: roundLine(500), metresPerPx: PX_M }),
  );
  expect(result.current.placed).toBe(drawn);
});

test("a line drawn on a photo's outline joins it where it is; «Undo» brings the photo back", async () => {
  const [first] = SAMPLE_PICTURES;
  const { result } = await setUp();
  await act(async () => result.current.onCanvas({ type: "centre", point: MIDDLE }));
  await act(async () => result.current.pickSample(first));
  const picture = result.current.placed;
  await act(async () => result.current.setMode("draw"));
  await act(async () =>
    result.current.onCanvas({
      type: "drawn",
      metresPerPx: PX_M,
      line: [fromPlane(MIDDLE, [0, 0]), fromPlane(MIDDLE, [0, 300])],
    }),
  );
  const joined = result.current.placed;
  if (joined?.figure.kind !== "drawing") throw new Error("no drawing");
  expect(joined.figure.outline).toEqual(first.outline.points);
  expect(joined.figure.details).toHaveLength((first.outline.strokes ?? []).length + 1);
  expect(joined.centre).toBe(picture?.centre);
  expect(joined.unitM).toBe(picture?.unitM);
  await act(async () => result.current.undo());
  expect(result.current.placed).toEqual(picture);
});

test("the eraser takes the piece under the finger, a shape whole; «Undo» puts it back", async () => {
  const { result } = await setUp();
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line: roundLine(800), metresPerPx: PX_M }),
  );
  await act(async () =>
    result.current.onCanvas({
      type: "drawn",
      metresPerPx: PX_M,
      line: [fromPlane(MIDDLE, [0, 0]), fromPlane(MIDDLE, [0, -780])],
    }),
  );
  const both = result.current.placed;
  await act(async () => result.current.setMode("erase"));
  // A tap on nothing does nothing.
  await act(async () =>
    result.current.onCanvas({
      type: "drawn",
      line: [fromPlane(MIDDLE, [400, 300])],
      metresPerPx: PX_M,
    }),
  );
  expect(result.current.placed).toBe(both);
  expect(result.current.canUndo).toBe(true);
  // A tap on the detail takes a finger's width of it: the piece cut off
  // joins the drawing again by a link, over the gap.
  await act(async () =>
    result.current.onCanvas({
      type: "drawn",
      line: [fromPlane(MIDDLE, [5, -300])],
      metresPerPx: PX_M,
    }),
  );
  const cut = result.current.placed?.figure;
  if (cut?.kind !== "drawing") throw new Error("no drawing");
  expect(cut.outline).toEqual(both?.figure.kind === "drawing" && both.figure.outline);
  expect(cut.details).toHaveLength(2);
  expect(cut.linked).toEqual([false, true]);
  const [link] = result.current.canvas.links.slice(2);
  expect(link).toBe(true);
  await act(async () => result.current.undo());
  expect(result.current.placed?.figure).toEqual(both?.figure);
  // «Redo» cuts it again.
  expect(result.current.canRedo).toBe(true);
  await act(async () => result.current.redo());
  expect(result.current.placed?.figure).toEqual(cut);
  await act(async () => result.current.undo());

  // A shape of the catalogue goes whole, and comes back with «Undo».
  await act(async () => result.current.pick("heart"));
  const heart = result.current.placed;
  const [line] = lookOf({ kind: "shape", shape: "heart" }, true).lines;
  const [x, y] = line[2];
  const on = fromPlane(heart!.centre, [x * heart!.unitM, y * heart!.unitM]);
  await act(async () => result.current.setMode("erase"));
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line: [on], metresPerPx: PX_M }),
  );
  expect(result.current.placed).toBeNull();
  await act(async () => result.current.undo());
  expect(result.current.placed).toEqual(heart);
});

test("«Edit the drawing» puts the lines on the map at the start, as long as asked, ready to draw on", async () => {
  const { result } = await setUp();
  await act(async () => result.current.setMode("move"));
  const framing = result.current.canvas.framing;
  let put = false;
  await act(async () => {
    put = result.current.edit(
      {
        outline: [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
          [-1, -1],
        ],
        details: [],
      },
      6000,
    );
  });
  expect(put).toBe(true);
  expect(result.current.placed?.figure.kind).toBe("drawing");
  expect(result.current.placed?.centre).toEqual(TRENTO);
  expect(result.current.distanceM).toBeCloseTo(6000);
  expect(result.current.mode).toBe("draw");
  expect(result.current.canvas.framing).toBe(framing + 1);
  // Lines that make no drawing put nothing.
  await act(async () => {
    put = result.current.edit(
      {
        outline: [
          [-1, 0],
          [1, 0],
        ],
        details: [],
      },
      6000,
    );
  });
  expect(put).toBe(false);
  await act(async () => result.current.undo());
  expect(result.current.placed).toBeNull();
});

test("«Edit the drawing» on a member's drawing puts its track where it was run, as big, ready to draw on", async () => {
  // Away from the start of «Draw»: the track stays where it is (TASK-346).
  const track = roundLine(700);
  const { lines, centre, unitM } = trackInPlace(track);
  const { result } = await setUp();
  await act(async () => result.current.setMode("move"));
  const framing = result.current.canvas.framing;
  let put = false;
  await act(async () => {
    put = result.current.editInPlace(lines, centre, unitM);
  });
  expect(put).toBe(true);
  const placed = result.current.placed;
  expect(placed?.figure.kind).toBe("drawing");
  expect(placed?.centre).toEqual(centre);
  expect(placed?.unitM).toBe(unitM);
  expect(metresBetween(centre, MIDDLE)).toBeLessThan(25);
  // Its lines lie on the track, and its route starts where the run did.
  for (const point of placedLines(placed!)[0]) {
    expect(Math.min(...track.map((p) => metresBetween(p, point)))).toBeLessThan(25);
  }
  expect(metresBetween(placedStart(placed!), track[0])).toBeLessThan(1);
  expect(result.current.request?.start).toBeDefined();
  expect(metresBetween(result.current.request!.start, track[0])).toBeLessThan(1);
  expect(result.current.mode).toBe("draw");
  expect(result.current.canvas.framing).toBe(framing + 1);
  await act(async () => result.current.undo());
  expect(result.current.placed).toBeNull();
});

test("«Edit the drawing» in place keeps a track longer than «Draw» offers within its distances", async () => {
  const { result } = await setUp({ limitsM: [1000, 3000] });
  const { lines, centre, unitM } = trackInPlace(roundLine(1500));
  await act(async () => {
    result.current.editInPlace(lines, centre, unitM);
  });
  expect(result.current.placed?.centre).toEqual(centre);
  expect(result.current.distanceM).toBeCloseTo(3000);
});

test("an edit that brings another sport is as long as that one allows, not the old one", async () => {
  // A 10 km run opened with «Paddle» chosen: the limits of the run come with
  // the next render.
  const { result, rerender } = await setUp({ limitsM: [1000, 3000] });
  const { lines, centre, unitM } = trackInPlace(roundLine(1500));
  await act(async () => {
    result.current.editInPlace(lines, centre, unitM);
  });
  expect(result.current.distanceM).toBeCloseTo(3000);
  await rerender({ limitsM: [1000, 21_000] });
  expect(result.current.placed?.unitM).toBeCloseTo(unitM);
  expect(result.current.distanceM).toBeGreaterThan(8000);
});

test("lines that make no drawing put nothing in place", async () => {
  const { result } = await setUp();
  let put = true;
  await act(async () => {
    put = result.current.editInPlace(
      {
        outline: [
          [-1, 0],
          [1, 0],
        ],
        details: [],
      },
      MIDDLE,
      500,
    );
  });
  expect(put).toBe(false);
  expect(result.current.placed).toBeNull();
});

test("«+ photo»: the outline the engine traced is put on the map", async () => {
  const outline: ImageOutline = {
    points: [
      [-1, -1],
      [1, -1],
      [0, 1],
      [-1, -1],
    ],
    image_points: [
      [0, 1],
      [1, 1],
      [0.5, 0],
      [0, 1],
    ],
    aspect: 1,
    strokes: [],
  };
  jest.mocked(requestImageOutline).mockResolvedValue({ kind: "outline", outline });
  const pick = jest.fn(async (): Promise<Picked> => ({
    kind: "picked",
    picture: { uri: "file:///cat.jpg", width: 640, height: 480 },
    base64: "abc",
  }));
  const { result } = await setUp({ pick });
  await act(async () => result.current.onCanvas({ type: "centre", point: MIDDLE }));
  await act(async () => result.current.choosePhoto());
  expect(pick).toHaveBeenCalledWith("library");
  expect(result.current.photo.status).toBe("traced");
  expect(result.current.placed?.figure).toEqual({
    kind: "picture",
    outline: outline.points,
    strokes: [],
  });
  expect(result.current.distanceM).toBeCloseTo(5000);
  expect(result.current.request).toMatchObject({
    outline: outline.points,
    distance_m: 5000,
  });
});

test("«Try 8 km» makes the figure that size and gives its request", async () => {
  const { result } = await setUp();
  await act(async () => result.current.pick("heart"));
  let sized: ReturnType<typeof result.current.sizeTo> = null;
  await act(async () => {
    sized = result.current.sizeTo(8000);
  });
  expect(sized).toMatchObject({ shape: "heart", distance_m: 8000 });
  expect(result.current.request).toEqual(sized);
  expect(result.current.distanceM).toBeCloseTo(8000);
});

test("a ready-made picture of «Draw» is a tile: its outline goes on the map", async () => {
  const [first, second] = SAMPLE_PICTURES;
  const { result } = await setUp();
  await act(async () => result.current.onCanvas({ type: "centre", point: MIDDLE }));
  await act(async () => result.current.pickSample(first));
  expect(result.current.placed?.figure).toEqual({
    kind: "picture",
    outline: first.outline.points,
    strokes: first.outline.strokes ?? [],
    sample: first.id,
  });
  expect(result.current.distanceM).toBeCloseTo(5000);
  expect(isImageRequest(result.current.request!)).toBe(true);
  // The same tile again changes nothing; another takes its place, as big.
  const placed = result.current.placed;
  await act(async () => result.current.pickSample(first));
  expect(result.current.placed).toBe(placed);
  await act(async () => result.current.pickSample(second));
  expect(result.current.placed?.figure).toMatchObject({ sample: second.id });
  expect(result.current.placed?.unitM).toBe(placed?.unitM);
});

/** A point tapped with «Line», `x`, `y` metres from the middle. */
function tapAt(x: number, y: number) {
  return {
    type: "drawn" as const,
    line: [fromPlane(MIDDLE, [x, y])],
    metresPerPx: PX_M,
  };
}

test("«Line» taps a straight line point by point, and closes it on its first point", async () => {
  const { result } = await setUp();
  await act(async () => result.current.setMode("line"));
  await act(async () => result.current.onCanvas(tapAt(0, 0)));
  // One point is no line yet: it shows, and «Undo» takes it.
  expect(result.current.placed).toBeNull();
  expect(result.current.canvas.marks).toHaveLength(1);
  expect(result.current.tapping).toBe(true);
  await act(async () => result.current.onCanvas(tapAt(600, 0)));
  const open = result.current.placed?.figure;
  if (open?.kind !== "drawing") throw new Error("no drawing");
  expect(open.details).toEqual([expect.any(Array)]);
  expect(open.details[0]).toHaveLength(2);
  await act(async () => result.current.onCanvas(tapAt(600, 600)));
  expect(result.current.canvas.marks).toHaveLength(3);
  const three = result.current.placed;
  // Near the first point: closed, the outline of a triangle.
  await act(async () => result.current.onCanvas(tapAt(20, 10)));
  const closed = result.current.placed?.figure;
  if (closed?.kind !== "drawing") throw new Error("no drawing");
  expect(closed.outline).toHaveLength(4);
  expect(closed.details).toEqual([]);
  expect(result.current.tapping).toBe(false);
  expect(result.current.canvas.marks).toEqual([]);
  expect(result.current.distanceM).toBeCloseTo(600 + 600 + 600 * Math.SQRT2, -1);
  // «Undo» opens it again, the line still being tapped.
  await act(async () => result.current.undo());
  expect(result.current.placed?.figure).toEqual(three?.figure);
  expect(result.current.canvas.marks).toHaveLength(3);
  // Its last point again finishes it.
  await act(async () => result.current.onCanvas(tapAt(610, 590)));
  expect(result.current.tapping).toBe(false);
  expect(result.current.placed?.figure).toEqual(three?.figure);
});

test("«Line» on a drawing starts on it, or joins it by a link from away", async () => {
  const { result } = await setUp();
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line: roundLine(800), metresPerPx: PX_M }),
  );
  await act(async () => result.current.setMode("line"));
  // From the circle in: a detail starting on it.
  await act(async () => result.current.onCanvas(tapAt(790, 0)));
  await act(async () => result.current.onCanvas(tapAt(0, 0)));
  const inside = result.current.placed?.figure;
  if (inside?.kind !== "drawing") throw new Error("no drawing");
  expect(inside.details).toHaveLength(1);
  expect(inside.linked).toEqual([false]);
  // Finished, a new one far outside joins it by a link.
  await act(async () => result.current.onCanvas(tapAt(0, 0)));
  await act(async () => result.current.onCanvas(tapAt(2000, 0)));
  await act(async () => result.current.onCanvas(tapAt(2000, 600)));
  const outside = result.current.placed?.figure;
  if (outside?.kind !== "drawing") throw new Error("no drawing");
  expect(outside.linked).toEqual([false, true]);
  expect(outside.details[1]).toHaveLength(3);
  expect(result.current.canvas.links).toEqual([false, false, true]);
});

test("«Clear all» takes the figure away; «Undo» puts it back, «Redo» clears it again", async () => {
  const { result } = await setUp();
  await act(async () => result.current.clear());
  expect(result.current.canUndo).toBe(false);
  await act(async () => result.current.pick("heart"));
  const heart = result.current.placed;
  await act(async () => result.current.clear());
  expect(result.current.placed).toBeNull();
  await act(async () => result.current.undo());
  expect(result.current.placed).toEqual(heart);
  await act(async () => result.current.redo());
  expect(result.current.placed).toBeNull();
  expect(result.current.canRedo).toBe(false);
  // A new change forgets what «Redo» would do.
  await act(async () => result.current.undo());
  expect(result.current.canRedo).toBe(true);
  await act(async () => result.current.pick("star"));
  expect(result.current.canRedo).toBe(false);
});

test("a line held and dragged bends where it is held; across the outline it does not", async () => {
  const { result } = await setUp();
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line: roundLine(800), metresPerPx: PX_M }),
  );
  const circle = result.current.placed;
  const length = result.current.distanceM ?? 0;
  expect(result.current.canvas.bendable).toEqual([0]);
  await act(async () => result.current.setMode("move"));
  await act(async () =>
    result.current.onCanvas({
      type: "bent",
      from: fromPlane(MIDDLE, [800, 0]),
      to: fromPlane(MIDDLE, [1100, 0]),
      metresPerPx: PX_M,
    }),
  );
  expect(result.current.problem).toBeNull();
  expect(result.current.placed?.figure).not.toEqual(circle?.figure);
  expect(result.current.distanceM).toBeGreaterThan(length);
  const bentOnce = result.current.placed;
  // Past the other side the outline would cross itself: nothing changes.
  await act(async () =>
    result.current.onCanvas({
      type: "bent",
      from: fromPlane(MIDDLE, [0, 800]),
      to: fromPlane(MIDDLE, [0, -1300]),
      metresPerPx: PX_M,
    }),
  );
  expect(result.current.problem).toBe("crosses");
  expect(result.current.placed).toBe(bentOnce);
  await act(async () => result.current.undo());
  expect(result.current.placed?.figure).toEqual(circle?.figure);
  // A shape of the catalogue does not bend.
  await act(async () => result.current.pick("heart"));
  expect(result.current.canvas.bendable).toEqual([]);
});

describe("pieces (TASK-402 part B)", () => {
  /** A heart in the middle of the map, then «Add» on. */
  async function heartToAddTo() {
    const hook = await setUp();
    const { result } = hook;
    await act(async () => result.current.onCanvas({ type: "centre", point: MIDDLE }));
    await act(async () => result.current.pick("heart"));
    await act(async () => result.current.pieces.setAdding(true));
    return hook;
  }

  /** The middle of the map moved `east` metres, then `shape` added there. */
  async function addAt(
    result: Awaited<ReturnType<typeof setUp>>["result"],
    shape: "star" | "heart" | "moon" | "horse",
    east: number,
  ) {
    await act(async () =>
      result.current.onCanvas({ type: "centre", point: fromPlane(MIDDLE, [east, 0]) }),
    );
    await act(async () => result.current.pick(shape));
  }

  test("with «Add» a tile adds a piece, chosen, and «Draw route» asks for one drawing", async () => {
    const { result } = await heartToAddTo();
    const heartRequest = result.current.request;
    await addAt(result, "star", 3000);
    expect(result.current.pieces.count).toBe(2);
    expect(result.current.pieces.chosen?.figure).toEqual({
      kind: "shape",
      shape: "star",
    });
    expect(result.current.placed?.figure).toEqual({ kind: "shape", shape: "heart" });
    // One route: the heart's outline, the star a detail joined by a link.
    const request = result.current.request;
    expect(request).not.toEqual(heartRequest);
    if (request === null || !isImageRequest(request)) throw new Error("no image");
    expect(request.strokes).toHaveLength(1);
    expect(result.current.canvas.links).toEqual([false, true]);
    expect(result.current.canvas.choosing).toBe(true);
    // The star alone moves, its box drawn round it.
    expect(result.current.canvas.chosen).toEqual([1]);
    expect(result.current.canvas.box).toHaveLength(5);
    expect(result.current.canvas.centre).toEqual(fromPlane(MIDDLE, [3000, 0]));
    // «Undo» takes it away: the heart alone asks what it asked.
    await act(async () => result.current.undo());
    expect(result.current.pieces.count).toBe(1);
    expect(result.current.request).toEqual(heartRequest);
  });

  test("a piece chosen moves, grows and turns alone; a tap outside takes them all", async () => {
    const { result } = await heartToAddTo();
    await addAt(result, "star", 3000);
    const heart = result.current.placed;
    const to = fromPlane(MIDDLE, [0, -4000]);
    await act(async () =>
      result.current.onCanvas({
        type: "figure",
        centre: to,
        factor: 1.5,
        done: true,
        turn: 30,
      }),
    );
    expect(result.current.placed).toEqual(heart);
    expect(result.current.pieces.chosen?.centre).toEqual(to);
    expect(result.current.turnDeg).toBe(30);
    await act(async () => result.current.turnBy(15));
    expect(result.current.pieces.chosen?.turnDeg).toBe(45);
    expect(result.current.placed?.turnDeg).toBeUndefined();
    // Each a step of «Undo».
    await act(async () => result.current.undo());
    expect(result.current.pieces.count).toBe(2);
    await act(async () => result.current.undo());
    expect(result.current.pieces.count).toBe(2);
    await act(async () => result.current.redo());
    await act(async () => result.current.redo());

    // A tap far away: the whole figure, which moves as one.
    await act(async () =>
      result.current.onCanvas({
        type: "tapped",
        point: fromPlane(MIDDLE, [30_000, 0]),
        metresPerPx: PX_M,
      }),
    );
    expect(result.current.pieces.chosen).toBeNull();
    expect(result.current.canvas.chosen).toEqual([]);
    const apart = metresBetween(result.current.placed!.centre, to);
    await act(async () =>
      result.current.onCanvas({
        type: "figure",
        centre: fromPlane(MIDDLE, [1000, 0]),
        factor: 1,
        done: true,
      }),
    );
    expect(result.current.placed?.centre).toEqual(fromPlane(MIDDLE, [1000, 0]));
    // The heart dragged 1 km east took the star with it.
    expect(result.current.pieces.count).toBe(2);
    const turnedAll = result.current.turnDeg;
    expect(turnedAll).toBe(0);
    // A tap on the star chooses it again.
    await act(async () => result.current.setMode("move"));
    const star = result.current.canvas.lines[1];
    await act(async () =>
      result.current.onCanvas({ type: "tapped", point: star[2], metresPerPx: PX_M }),
    );
    expect(result.current.pieces.chosen?.figure).toEqual({
      kind: "shape",
      shape: "star",
    });
    expect(
      metresBetween(
        result.current.placed!.centre,
        result.current.pieces.chosen!.centre,
      ),
    ).toBeCloseTo(apart, 0);
  });

  test("«Delete piece» takes the piece away; the first gone, the next gives the outline", async () => {
    const { result } = await heartToAddTo();
    await addAt(result, "star", 3000);
    await addAt(result, "moon", -3000);
    expect(result.current.pieces.count).toBe(3);
    // The heart chosen and deleted: the star is the outline now.
    await act(async () =>
      result.current.onCanvas({
        type: "tapped",
        point: result.current.canvas.lines[0][0],
        metresPerPx: PX_M,
      }),
    );
    expect(result.current.pieces.chosen?.figure).toEqual({
      kind: "shape",
      shape: "heart",
    });
    await act(async () => result.current.pieces.deleteChosen());
    expect(result.current.pieces.count).toBe(2);
    expect(result.current.pieces.chosen).toBeNull();
    expect(result.current.placed?.figure).toEqual({ kind: "shape", shape: "star" });
    await act(async () => result.current.undo());
    expect(result.current.pieces.count).toBe(3);
    expect(result.current.placed?.figure).toEqual({ kind: "shape", shape: "heart" });
    // «Clear all» takes them all; «Undo» puts them back.
    await act(async () => result.current.clear());
    expect(result.current.placed).toBeNull();
    expect(result.current.pieces.count).toBe(0);
    await act(async () => result.current.undo());
    expect(result.current.pieces.count).toBe(3);
  });

  test("at most six pieces, and never more points than one route runs", async () => {
    const { result } = await heartToAddTo();
    for (let i = 1; i < 6; i += 1) {
      await addAt(result, "heart", i * 4000);
    }
    expect(result.current.pieces.count).toBe(6);
    expect(result.current.problem).toBeNull();
    await addAt(result, "star", 30_000);
    expect(result.current.pieces.count).toBe(6);
    expect(result.current.problem).toBe("too_many");

    // Horses have too many points for two.
    const other = await heartToAddTo();
    for (let i = 1; i < 6; i += 1) {
      await addAt(other.result, "horse", i * 4000);
    }
    expect(other.result.current.pieces.count).toBeLessThan(6);
    expect(other.result.current.problem).toBe("too_much");
  });

  test("with «Change» a tile changes the piece chosen, where it is", async () => {
    const { result } = await heartToAddTo();
    await addAt(result, "star", 3000);
    const star = result.current.pieces.chosen;
    await act(async () => result.current.pieces.setAdding(false));
    await act(async () => result.current.pick("moon"));
    expect(result.current.pieces.count).toBe(2);
    expect(result.current.placed?.figure).toEqual({ kind: "shape", shape: "heart" });
    expect(result.current.pieces.chosen).toEqual({
      ...star,
      figure: { kind: "shape", shape: "moon" },
    });
  });
});
