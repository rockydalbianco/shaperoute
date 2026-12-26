/**
 * The figure is drawn on its machine (asked by the user on 2026-12-16:
 * «aggiungi i macchinari»): every machine and cable exercise has one, the
 * parts stay in the box, the stack's top plates rise with the effort and
 * the cables and levers follow the hand.
 */
import { GYM_EXERCISES } from "./catalog";
import { effortOf, isStill, type Part, partsOf } from "./figureParts";
import { FRAMES, framesOf, MOVE_BOX, moveOf, MOVES, type Point } from "./moves";

/** The exercises done on a machine or a cable, drawn with it. */
const ON_A_MACHINE = [
  "chest_press_machine",
  "pec_deck",
  "cable_crossover",
  "assisted_pull_up",
  "lat_pulldown",
  "seated_cable_row",
  "row_machine",
  "straight_arm_pulldown",
  "smith_squat",
  "leg_press",
  "hack_squat",
  "leg_extension",
  "leg_curl",
  "glute_machine",
  "hip_abduction",
  "hip_adduction",
  "seated_calf_raise",
  "shoulder_press_machine",
  "reverse_pec_deck",
  "face_pull",
  "cable_curl",
  "biceps_curl_machine",
  "triceps_pushdown",
  "triceps_machine",
  "ab_crunch_machine",
  "cable_crunch",
  "treadmill",
  "curved_treadmill",
  "incline_chest_press_machine",
  "smith_bench_press",
  "assisted_dip",
  "pullover_machine",
  "back_extension_machine",
  "seated_leg_curl",
  "hip_thrust_machine",
  "cable_glute_kickback",
  "lateral_raise_machine",
  "cable_lateral_raise",
  "shoulder_internal_rotation",
  "shoulder_external_rotation",
  "torso_rotation_machine",
];

function pointsOf(part: Part): readonly Point[] {
  return part.kind === "stroke" ? [...part.from, ...part.to] : part.at;
}

test("every machine and cable exercise is drawn on its machine", () => {
  const keys = new Set(GYM_EXERCISES.map((exercise) => exercise.key));
  for (const key of ON_A_MACHINE) {
    expect([key, keys.has(key)]).toEqual([key, true]);
    expect([key, (moveOf(key)?.machine ?? []).length > 0]).toEqual([key, true]);
  }
});

test("every part has a value per frame and stays in the box", () => {
  for (const exercise of GYM_EXERCISES) {
    const move = moveOf(exercise);
    if (move === null) {
      continue;
    }
    for (const part of partsOf(move)) {
      const lists = part.kind === "stroke" ? [part.from, part.to] : [part.at];
      for (const list of lists) {
        expect(list).toHaveLength(FRAMES + 1);
      }
      for (const [x, y] of pointsOf(part)) {
        expect([exercise.key, x >= -3 && x <= MOVE_BOX + 3]).toEqual([
          exercise.key,
          true,
        ]);
        expect([exercise.key, y >= -3 && y <= MOVE_BOX + 3]).toEqual([
          exercise.key,
          true,
        ]);
      }
    }
  }
});

test("the top plates of the stack rise as the move gets hard, then come back", () => {
  const parts = partsOf(MOVES.fly_seated);
  const moving = parts.filter((part) => part.kind === "block" && part.shade === "load");
  expect(moving).toHaveLength(2);
  const plate = moving[0];
  if (plate.kind !== "block") {
    throw new Error("a plate is a block");
  }
  const rest = plate.at[0][1];
  const hardest = plate.at[FRAMES / 2][1];
  expect(hardest).toBeLessThan(rest - 6);
  expect(plate.at[FRAMES][1]).toBeCloseTo(rest, 6);
  // The plates below stay down.
  const resting = parts.filter(
    (part) => part.kind === "block" && part.shade === "plate",
  );
  expect(resting.length).toBeGreaterThan(3);
  expect(resting.every(isStill)).toBe(true);
});

test("the effort goes from 0 at the first pose to 1 at the hardest", () => {
  const effort = effortOf(framesOf(MOVES.pulldown), "hand");
  expect(effort[0]).toBe(0);
  expect(effort[FRAMES / 2]).toBeCloseTo(1, 6);
  expect(Math.max(...effort)).toBeCloseTo(1, 6);
});

test("the cable of the lat machine ends at the hand, frame by frame", () => {
  const frames = framesOf(MOVES.pulldown);
  const cables = partsOf(MOVES.pulldown).filter(
    (part) => part.kind === "stroke" && part.shade === "cable" && !isStill(part),
  );
  const last = cables[cables.length - 1];
  if (last.kind !== "stroke") {
    throw new Error("a cable is a stroke");
  }
  frames.forEach((pose, i) => {
    expect(last.to[i][0]).toBeCloseTo(pose.hand[0], 6);
    expect(last.to[i][1]).toBeCloseTo(pose.hand[1], 6);
  });
});

test("the body is drawn over the machine, the head last but for what is in front", () => {
  const parts = partsOf(MOVES.leg_extension);
  const firstBody = parts.findIndex((part) => part.shade === "near");
  const lastMachine = parts.findIndex(
    (part, index) =>
      index > firstBody && (part.shade === "frame" || part.shade === "plate"),
  );
  expect(firstBody).toBeGreaterThan(0);
  expect(lastMachine).toBe(-1);
  // The roller of the leg extension sits on the shin, in front of it.
  expect(parts[parts.length - 1]).toMatchObject({ kind: "disc", shade: "pad" });
});
