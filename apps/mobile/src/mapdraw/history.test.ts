import type { Figure, Placed } from "./figure";
import {
  type Drawn,
  type History,
  historyRows,
  NO_HISTORY,
  restored,
  type Step,
  stepTo,
  toolOfFigure,
  toolOfMode,
  wentTo,
} from "./history";

// The history of «Draw on the map» (TASK-347 part E5): each step with its
// tool, and «go back to» a step as many «Undo» or «Redo» in a row.

const LINE: Figure = {
  kind: "drawing",
  outline: [
    [0, 0],
    [1, 0],
  ],
  details: [],
};
const BENT: Figure = {
  kind: "drawing",
  outline: [
    [0, 0],
    [1, 1],
  ],
  details: [],
};
const HEART: Figure = { kind: "shape", shape: "heart" };

const at = (figure: Figure, unitM = 100): Placed => ({
  figure,
  centre: [46.07, 11.12],
  unitM,
});
const drawn = (placed: Placed | null): Drawn => ({ placed, rest: [], straight: null });

/** The map as «Undo» and «Redo» leave it, from nothing: a line drawn, a
 * heart in its place, then bent back to a line where the heart is. */
function threeSteps(): { history: History; now: Drawn } {
  const steps: Step[] = [
    stepTo("put", drawn(null), "draw"),
    stepTo("put", drawn(at(LINE)), "shape"),
    stepTo("swap", drawn(at(HEART, 200)), "move"),
  ];
  return { history: { steps, undone: [] }, now: drawn(at(BENT, 200)) };
}

test("a step takes the map back to how it was, with its tool", () => {
  expect(stepTo("put", drawn(at(LINE)), "draw")).toEqual({
    kind: "put",
    before: at(LINE),
    straight: null,
    rest: [],
    tool: "draw",
  });
  // Only the lines, where the figure is then; nothing there, the whole.
  expect(stepTo("swap", drawn(at(LINE)), "erase")).toMatchObject({
    kind: "swap",
    before: LINE,
    tool: "erase",
  });
  expect(stepTo("swap", drawn(null), "erase")).toMatchObject({
    kind: "put",
    before: null,
  });
});

test("undone, a swap keeps where the figure is now", () => {
  const swap = stepTo("swap", drawn(at(LINE)), "move");
  expect(restored(swap, drawn(at(BENT, 300)), false).placed).toEqual(at(LINE, 300));
  const straight = { kind: "first" as const, at: [46, 11] as [number, number] };
  const put = { ...stepTo("put", drawn(null), "line"), straight };
  expect(restored(put, drawn(at(LINE)), true).straight).toEqual(straight);
  expect(restored(put, drawn(at(LINE)), false).straight).toBeNull();
});

test("back to the beginning: all the steps undone, the last one next", () => {
  const { history, now } = threeSteps();
  const went = wentTo(history, now, 0, false);
  expect(went?.drawn.placed).toBeNull();
  expect(went?.history.steps).toEqual([]);
  expect(went?.history.undone.map((step) => step.tool)).toEqual([
    "move",
    "shape",
    "draw",
  ]);
});

test("back one step is one «Undo»; forward again is «Redo»", () => {
  const { history, now } = threeSteps();
  const back = wentTo(history, now, 2, false);
  expect(back?.drawn.placed).toEqual(at(HEART, 200));
  expect(back?.history.steps).toHaveLength(2);
  expect(back?.history.undone).toHaveLength(1);
  const again = wentTo(back!.history, back!.drawn, 3, false);
  expect(again?.drawn.placed).toEqual(at(BENT, 200));
  expect(again?.history.undone).toEqual([]);
  expect(again?.history.steps.map((step) => step.tool)).toEqual([
    "draw",
    "shape",
    "move",
  ]);
});

test("from the beginning to a step in the middle, through those before", () => {
  const { history, now } = threeSteps();
  const start = wentTo(history, now, 0, false)!;
  const middle = wentTo(start.history, start.drawn, 2, false);
  expect(middle?.drawn.placed).toEqual(at(HEART, 200));
  expect(middle?.history.steps.map((step) => step.tool)).toEqual(["draw", "shape"]);
  expect(middle?.history.undone.map((step) => step.tool)).toEqual(["move"]);
});

test("each step starts from the map as it shows what was put back", () => {
  const { history, now } = threeSteps();
  // The map makes every figure 50 m a unit, as its distances would.
  const shown = (map: Drawn): Drawn => ({
    ...map,
    placed: map.placed === null ? null : { ...map.placed, unitM: 50 },
  });
  const went = wentTo(history, now, 1, false, shown);
  // Two undone: the heart swapped back, then the line in place of the heart
  // as the map shows it.
  expect(went?.drawn.placed).toEqual(at(LINE));
  expect(went?.history.undone[0]).toMatchObject({ before: BENT });
  expect(went?.history.undone[1]).toMatchObject({ before: at(HEART, 50) });
});

test("where it is, or out of the history: nothing to do", () => {
  const { history, now } = threeSteps();
  expect(wentTo(history, now, 3, false)).toBeNull();
  expect(wentTo(history, now, 4, false)).toBeNull();
  expect(wentTo(history, now, -1, false)).toBeNull();
  expect(wentTo(NO_HISTORY, drawn(null), 0, false)).toBeNull();
});

test("the rows: the beginning, the steps done, then those to redo", () => {
  const { history, now } = threeSteps();
  expect(historyRows(NO_HISTORY)).toEqual([
    { at: 0, tool: null, done: true, here: true },
  ]);
  const back = wentTo(history, now, 1, false)!;
  expect(historyRows(back.history)).toEqual([
    { at: 0, tool: null, done: true, here: false },
    { at: 1, tool: "draw", done: true, here: true },
    { at: 2, tool: "shape", done: false, here: false },
    { at: 3, tool: "move", done: false, here: false },
  ]);
});

test("the tools: the switch's own, and what a figure put is", () => {
  expect(toolOfMode("erase")).toBe("erase");
  expect(toolOfMode("measure")).toBe("move");
  expect(toolOfFigure(HEART)).toBe("shape");
  expect(
    toolOfFigure({ kind: "picture", outline: [], strokes: [], sample: "horse" }),
  ).toBe("picture");
  expect(toolOfFigure({ kind: "picture", outline: [], strokes: [] })).toBe("photo");
  expect(toolOfFigure(LINE)).toBe("edit");
});
