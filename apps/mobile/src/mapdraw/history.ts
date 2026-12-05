import type { CanvasMode } from "../map/messages";
import type { Figure, Placed } from "./figure";
import type { Straight } from "./tools";

/**
 * The history of «Draw on the map» (TASK-347 part E5): the steps «Undo»
 * takes back, each with the tool that made it, and «go back to» a step —
 * as many «Undo» or «Redo» as it takes, one after the other, so the
 * drawing is the same as with the buttons.
 */

/** What made a step: a tool of the switch, or what else changes the
 * figure. */
export type StepTool =
  | "draw"
  | "line"
  | "erase"
  | "move"
  | "turn"
  | "start"
  | "shape"
  | "picture"
  | "photo"
  | "delete"
  | "clear"
  | "edit";

/** What «Undo» takes back (TASK-281), and «Redo» puts again (TASK-331 part
 * B): a figure put on the map or drawn, or taken away, in place of what was
 * there; a tile, a line, the eraser, a point tapped or a bend that changed
 * the figure where it is, or turned it (TASK-402). With it, the straight
 * line being tapped then, and the pieces after the first as they were
 * (TASK-402 part B), and the tool that made it (TASK-347 part E5). Moving
 * and sizing a figure alone are not undone; with pieces, each piece added,
 * moved, turned or taken away is a step. */
export type Step = (
  { kind: "put"; before: Placed | null } | { kind: "swap"; before: Figure }
) & {
  straight: Straight | null;
  rest: Placed[];
  tool: StepTool;
};

/** What the map holds, as «Undo» and «Redo» see it: the figure, or its
 * first piece, the pieces after it and the straight line being tapped. */
export type Drawn = {
  placed: Placed | null;
  rest: Placed[];
  straight: Straight | null;
};

/** The steps done, the last one last, and those «Redo» would put again,
 * the next one last. */
export type History = { steps: Step[]; undone: Step[] };

export const NO_HISTORY: History = { steps: [], undone: [] };

/** The step that takes the map back to `drawn`: `put` the whole figure,
 * `swap` only its lines, where the figure is then. */
export function stepTo(kind: Step["kind"], drawn: Drawn, tool: StepTool): Step {
  const { placed, rest, straight } = drawn;
  return kind === "swap" && placed !== null
    ? { kind: "swap", before: placed.figure, straight, rest, tool }
    : { kind: "put", before: placed, straight, rest, tool };
}

/** The map once `step` is undone, or done again, from `drawn`: the
 * straight line only while «Line» is on. */
export function restored(step: Step, drawn: Drawn, keepStraight: boolean): Drawn {
  const placed =
    step.kind === "put"
      ? step.before
      : drawn.placed === null
        ? null
        : { ...drawn.placed, figure: step.before };
  return {
    placed,
    rest: step.rest,
    straight: keepStraight ? step.straight : null,
  };
}

/** The history and the map after going to `at` steps done: «Undo» while
 * more are done, «Redo» while fewer. `shown` is the map as it shows what is
 * put back, within its distances, which the step after starts from. Null
 * when it is where it is, or out of the history. The map given back is as
 * put back, before `shown`, as one «Undo» puts it. */
export function wentTo(
  history: History,
  drawn: Drawn,
  at: number,
  keepStraight: boolean,
  shown: (drawn: Drawn) => Drawn = (same) => same,
): { history: History; drawn: Drawn } | null {
  const total = history.steps.length + history.undone.length;
  if (!Number.isInteger(at) || at < 0 || at > total || at === history.steps.length) {
    return null;
  }
  const steps = [...history.steps];
  const undone = [...history.undone];
  let now = drawn;
  let put = drawn;
  while (steps.length !== at) {
    const back = steps.length > at;
    const step = (back ? steps : undone).pop() as Step;
    (back ? undone : steps).push(stepTo(step.kind, now, step.tool));
    put = restored(step, now, keepStraight);
    now = shown(put);
  }
  return { history: { steps, undone }, drawn: put };
}

/** A row of the history: the steps done up to it, the tool of its step —
 * none for the map as it was at the beginning —, whether it is done, and
 * whether the map is there now. */
export type HistoryRow = {
  at: number;
  tool: StepTool | null;
  done: boolean;
  here: boolean;
};

/** The history as «Draw on the map» shows it: its rows, and «go back to»
 * one, by its steps done. */
export type HistoryState = {
  rows: HistoryRow[];
  goTo: (at: number) => void;
};

/** The rows of `history` in the order they were done: the beginning, the
 * steps done, then those «Redo» would put again. */
export function historyRows(history: History): HistoryRow[] {
  const done = history.steps.length;
  const all = [...history.steps, ...[...history.undone].reverse()];
  return [
    { at: 0, tool: null, done: true, here: done === 0 },
    ...all.map((step, i) => ({
      at: i + 1,
      tool: step.tool,
      done: i < done,
      here: i + 1 === done,
    })),
  ];
}

/** The tool of a change made with the tool of the switch. */
export function toolOfMode(mode: CanvasMode): StepTool {
  // «Measure» changes nothing: a step made then is of «Move».
  return mode === "measure" ? "move" : mode;
}

/** The tool of a figure put on the map: a shape of the catalogue, a
 * ready-made picture, a photo traced or a drawing to edit. */
export function toolOfFigure(figure: Figure): StepTool {
  if (figure.kind === "shape") {
    return "shape";
  }
  if (figure.kind === "picture") {
    return figure.sample === undefined ? "photo" : "picture";
  }
  return "edit";
}
