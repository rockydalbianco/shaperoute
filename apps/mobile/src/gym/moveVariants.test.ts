/**
 * A move of its own for the exercises that shared one (TASK-619 part B):
 * each belongs to the catalog, no two exercises of a family move alike any
 * more, and the figure keeps the rules of `MOVES` (same joints in every
 * pose, inside the box, bones about their length).
 */
import * as geometry from "./bend";
import { GYM_EXERCISES } from "./catalog";
import { MOVE_VARIANTS } from "./moveVariants";
import {
  bend,
  BONES as BONE_LENGTHS,
  framesOf,
  type Joint,
  type Move,
  MOVE_BOX,
  MOVE_OF,
  MOVES,
  moveOf,
  type Point,
} from "./moves";

const BONES: readonly (readonly [Joint, Joint])[] = [
  ["neck", "hip"],
  ["neck", "elbow"],
  ["elbow", "hand"],
  ["hip", "knee"],
  ["knee", "foot"],
  ["neck", "elbow2"],
  ["elbow2", "hand2"],
  ["hip", "knee2"],
  ["knee2", "foot2"],
];

function distance(a: Point, b: Point): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/** The move an exercise is drawn with, as the app asks for it. */
function drawnWith(key: string): Move | null {
  return moveOf(key);
}

test("moves.ts still gives bend and the bones, the same ones", () => {
  expect(bend).toBe(geometry.bend);
  expect(BONE_LENGTHS).toBe(geometry.BONES);
});

test("an exercise with a move of its own is drawn with it", () => {
  for (const [key, move] of Object.entries(MOVE_VARIANTS)) {
    expect([key, moveOf(key) === move]).toEqual([key, true]);
  }
  // The first of a family keeps the family's.
  expect(moveOf("back_squat")).toBe(MOVES.squat);
  expect(moveOf("dumbbell_curl")).toBe(MOVES.curl);
});

test("no exercise of the catalog is left without a move", () => {
  const without = GYM_EXERCISES.filter(({ key }) => moveOf(key) === null);
  expect(without.map(({ key }) => key)).toEqual([]);
});

test("every variant is an exercise of the catalog that had a shared move", () => {
  const keys = new Set(GYM_EXERCISES.map((exercise) => exercise.key));
  for (const key of Object.keys(MOVE_VARIANTS)) {
    expect([key, keys.has(key), MOVE_OF[key] !== undefined]).toEqual([key, true, true]);
  }
});

test("no two exercises of the catalog move alike", () => {
  const byMove = new Map<Move, string[]>();
  for (const { key } of GYM_EXERCISES) {
    const move = drawnWith(key);
    if (move !== null) {
      byMove.set(move, [...(byMove.get(move) ?? []), key]);
    }
  }
  const shared = [...byMove.values()].filter((keys) => keys.length > 1);
  expect(shared).toEqual([]);
});

test("the poses of a variant have the same joints and stay in the box", () => {
  for (const [name, move] of Object.entries(MOVE_VARIANTS)) {
    expect(move.poses.length).toBeGreaterThanOrEqual(2);
    const joints = Object.keys(move.poses[0]).sort();
    for (const pose of move.poses) {
      expect([name, Object.keys(pose).sort()]).toEqual([name, joints]);
      for (const point of Object.values(pose) as Point[]) {
        for (const value of point) {
          expect([name, value >= -2 && value <= MOVE_BOX + 2]).toEqual([name, true]);
        }
      }
    }
    for (const [x1, y1, x2, y2] of move.props ?? []) {
      for (const value of [x1, y1, x2, y2]) {
        expect([name, value >= 0 && value <= MOVE_BOX]).toEqual([name, true]);
      }
    }
  }
});

test("the bones of a variant keep about their length through every frame", () => {
  const folded: string[] = [];
  for (const [name, move] of Object.entries(MOVE_VARIANTS)) {
    const frames = framesOf(move);
    for (const [a, b] of BONES) {
      if (frames[0][a] === undefined || frames[0][b] === undefined) {
        continue;
      }
      const lengths = frames.map((pose) =>
        distance(pose[a] as Point, pose[b] as Point),
      );
      if (Math.min(...lengths) < Math.max(...lengths) / 3) {
        folded.push(`${name} ${a}-${b}`);
      }
    }
  }
  expect(folded).toEqual([]);
});

test("the limbs are about as long as the figure's", () => {
  // Drawn by hand, a limb could come out twice its length: within 40%.
  const LONG: Partial<Record<string, number>> = {
    "neck-elbow": 12,
    "elbow-hand": 11,
    "hip-knee": 15,
    "knee-foot": 15,
    "neck-hip": 22,
  };
  const off: string[] = [];
  for (const [name, move] of Object.entries(MOVE_VARIANTS)) {
    for (const pose of move.poses) {
      for (const [a, b] of BONES) {
        const bone = LONG[`${a}-${b}`];
        const from = pose[a];
        const to = pose[b];
        if (bone === undefined || from === undefined || to === undefined) {
          continue;
        }
        if (distance(from, to) > bone * 1.4) {
          off.push(`${name} ${a}-${b} ${Math.round(distance(from, to))}`);
        }
      }
    }
  }
  expect(off).toEqual([]);
});
