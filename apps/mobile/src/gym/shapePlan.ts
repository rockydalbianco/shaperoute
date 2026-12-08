import {
  GYM_PLAN_SHAPE_TARGETS_M,
  type GymPlanRun,
  type GymPlanShapeSet,
  type GymProgram,
  type Shape,
} from "@shaperoute/shared-types";

import { shapeName } from "../i18n/shapeNames";
import { wordDistanceM } from "../route/wordInput";

/**
 * A shape every run (TASK-600, ADR-0466; the table the user approved on
 * 2026-12-08, «Sì, questa»): the plan keeps only the table's name
 * (`shapes: "v1"`), the phone works out each run's shape from it. A table
 * changed later is a new name, so a plan already made keeps its shapes.
 *
 * Blocks of 4 weeks, again from the first in a longer plan: the basic
 * shapes, simple animals, short words, things. The easy runs draw the
 * week's shape, the long run the block's hardest; the 4th week, the lighter
 * one, has its own; the race day is the trophy. Intervals draw nothing: the
 * pace matters there. A word only when the day's distance has room for its
 * letters; else the block's basic shape. No AI: the route is the engine's.
 */

/** What a run of the plan draws: a shape of the catalogue, or a word. */
export type DayShape = { kind: "shape"; shape: Shape } | { kind: "word"; word: string };

type Block = {
  /** The shape of each of the first three weeks: its easy runs. */
  weeks: readonly [DayShape, DayShape, DayShape];
  /** The long run of the first three weeks; absent: the week's own. */
  long?: DayShape;
  /** Every run of the 4th week, the lighter one. */
  light: DayShape;
  /** In place of a word the day has no room for. */
  basic: DayShape;
};

const shape = (one: Shape): DayShape => ({ kind: "shape", shape: one });
const word = (one: string): DayShape => ({ kind: "word", word: one });

export const SHAPE_TABLES: Readonly<Record<GymPlanShapeSet, readonly Block[]>> = {
  v1: [
    {
      weeks: [shape("circle"), shape("heart"), shape("star")],
      long: shape("star"),
      light: shape("moon"),
      basic: shape("circle"),
    },
    {
      weeks: [shape("fish"), shape("turtle"), shape("snail")],
      long: shape("snail"),
      light: shape("smiley"),
      basic: shape("fish"),
    },
    {
      // The words are the block's hardest: the long run draws the week's.
      weeks: [word("RUN"), word("GO"), word("MUW")],
      light: shape("smiley"),
      basic: shape("heart"),
    },
    {
      weeks: [shape("sun"), shape("flower"), shape("leaf")],
      long: shape("leaf"),
      light: shape("moon"),
      basic: shape("sun"),
    },
  ],
};

/** The race day's shape. */
export const RACE_SHAPE: DayShape = shape("trophy");

/** Whether `program` leads to a run a plan with shapes leads to. */
export function leadsToShapedRun(program: Pick<GymProgram, "target">): boolean {
  const target = program.target;
  return (
    target !== undefined &&
    target.sport === "run" &&
    target.distance_m !== undefined &&
    (GYM_PLAN_SHAPE_TARGETS_M as readonly number[]).includes(target.distance_m)
  );
}

/** Whether a target of `metres` of running can have shapes. */
export function isShapedTarget(metres: number): boolean {
  return (GYM_PLAN_SHAPE_TARGETS_M as readonly number[]).includes(metres);
}

/**
 * What the run `run` of week `week` (1-based) of `program` draws: null for
 * a plan without shapes, for intervals and for a run given by its time
 * with a word that needs a distance. The last week's long run is the race.
 */
export function shapeOfRun(
  program: Pick<GymProgram, "shapes" | "target" | "weeks">,
  week: number,
  run: GymPlanRun,
): DayShape | null {
  if (program.shapes === undefined || !leadsToShapedRun(program)) {
    return null;
  }
  if (run.kind === "intervals") {
    return null;
  }
  if (week === program.weeks && run.kind === "long") {
    return RACE_SHAPE;
  }
  // A table of a newer app than this one: its runs without shapes here.
  const blocks = SHAPE_TABLES[program.shapes] as readonly Block[] | undefined;
  if (blocks === undefined) {
    return null;
  }
  const block = blocks[Math.floor((week - 1) / 4) % blocks.length];
  const slot = (week - 1) % 4;
  const chosen =
    slot === 3
      ? block.light
      : run.kind === "long"
        ? (block.long ?? block.weeks[slot])
        : block.weeks[slot];
  if (chosen.kind === "word") {
    const metres = run.distance_m;
    if (metres === undefined || metres < wordDistanceM(chosen.word)) {
      return block.basic;
    }
  }
  return chosen;
}

/** «Heart», «RUN»: the shape as the plan writes it. */
export function dayShapeText(one: DayShape): string {
  return one.kind === "word" ? one.word : shapeName(one.shape);
}

/** «Heart», «RUN»: the shape as a line begins with it (TASK-600 part C,
 * «Draw: Heart · 5 km»). */
export function dayShapeTitle(one: DayShape): string {
  const text = dayShapeText(one);
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}
