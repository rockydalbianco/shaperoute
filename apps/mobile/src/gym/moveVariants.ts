import { bend, BONES } from "./bend";
import type { Move, Point, Pose } from "./moves";

/**
 * A move of its own for each exercise that shared one (TASK-619 part B, the
 * user's «sì, poi fai le animazioni doppie» of 2026-12-16): the six curls,
 * the four bench presses, the four squats, the four bikes and the others no
 * longer move alike. Each differs in how the body moves, in what it sits
 * or lies on, or in what it holds; the first exercise of each family keeps
 * the move of `MOVES`.
 *
 * Same box and rules as `MOVES`: 80 × 80, floor at y = 74, the figure
 * facing right, the far arm and leg ending in 2.
 */

/** The elbow between the neck and the hand: `side` as in `bend`. */
function arm(neck: Point, hand: Point, side: 1 | -1 = -1): Point {
  return bend(neck, hand, BONES.upperArm, BONES.forearm, side);
}

/** The knee between the hip and the foot: `side` as in `bend`. */
function leg(hip: Point, foot: Point, side: 1 | -1 = 1): Point {
  return bend(hip, foot, BONES.thigh, BONES.shin, side);
}

/** A pose from its body and where the hand and the foot are. */
function pose(
  head: Point,
  neck: Point,
  hip: Point,
  hand: Point,
  foot: Point,
  { armSide = -1, legSide = 1 }: { armSide?: 1 | -1; legSide?: 1 | -1 } = {},
): Pose {
  return {
    head,
    neck,
    hip,
    elbow: arm(neck, hand, armSide),
    hand,
    knee: leg(hip, foot, legSide),
    foot,
  };
}

/** Standing up, arms down (as `MOVES`' stand). */
const STAND: Pose = {
  head: [40, 13],
  neck: [40, 21],
  hip: [40, 43],
  elbow: [41, 33],
  hand: [42, 44],
  knee: [41, 58],
  foot: [40, 73],
};

/** The forearm curled up to the shoulder, the elbow by the side. */
const CURLED = { elbow: [42, 33], hand: [50, 25] } as const;

/** Lying on a flat bench (as `MOVES`' bench). */
const ON_BENCH = {
  head: [11, 51],
  neck: [19, 52],
  hip: [41, 52],
  knee: [54, 58],
  foot: [58, 73],
} as const;

const FLAT_BENCH = [
  [6, 57, 52, 57],
  [11, 57, 11, 74],
  [47, 57, 47, 74],
] as const;

/** A low seat without a back. */
const STOOL = [
  [24, 60, 40, 60],
  [32, 60, 32, 74],
] as const;

/** Sitting up straight on a stool, facing a pad. */
const UPRIGHT = {
  head: [37, 26] as Point,
  neck: [36, 34] as Point,
  hip: [32, 56] as Point,
};
const UPRIGHT_FOOT: Point = [50, 73];

/** Standing from the front, legs apart. */
const FRONT_STAND = {
  head: [40, 13],
  neck: [40, 21],
  hip: [40, 43],
  knee: [37, 58],
  foot: [36, 73],
  knee2: [43, 58],
  foot2: [44, 73],
} as const;

/** The pedals turn around `center`; the far foot is opposite. */
function pedals(
  hip: Point,
  center: Point,
  angle: number,
  radius = 6,
): Pick<Pose, "knee" | "foot" | "knee2" | "foot2"> {
  const at = (a: number): Point => [
    center[0] + radius * Math.cos(a),
    center[1] + radius * Math.sin(a),
  ];
  const foot = at(angle);
  const foot2 = at(angle + Math.PI);
  return { knee: leg(hip, foot), foot, knee2: leg(hip, foot2), foot2 };
}

const QUARTERS = [0, 1, 2, 3].map((quarter) => (quarter * Math.PI) / 2);

/** Leaning low over the bars of a spin bike. */
function spinPose(angle: number): Pose {
  const neck: Point = [55, 27];
  const hand: Point = [66, 40];
  const hip: Point = [34, 37];
  return {
    head: [62, 23],
    neck,
    hip,
    elbow: arm(neck, hand, 1),
    hand,
    ...pedals(hip, [44, 64], angle),
  };
}

/** Sitting back in a recumbent bike, the pedals in front. */
function recumbentPose(angle: number): Pose {
  const neck: Point = [25, 35];
  const hand: Point = [36, 52];
  const hip: Point = [31, 57];
  return {
    head: [22, 27],
    neck,
    hip,
    elbow: arm(neck, hand),
    hand,
    ...pedals(hip, [54, 55], angle),
  };
}

/** The air bike: the handles go back and forth with the pedals. */
function airBikePose(angle: number): Pose {
  const neck: Point = [52, 24];
  const hip: Point = [34, 40];
  const hand: Point = [61 + 4 * Math.cos(angle + Math.PI), 34];
  const hand2: Point = [61 + 4 * Math.cos(angle), 34];
  return {
    head: [58, 19],
    neck,
    hip,
    elbow: arm(neck, hand, 1),
    hand,
    elbow2: arm(neck, hand2, 1),
    hand2,
    ...pedals(hip, [42, 66], angle),
  };
}

/** The elliptical: the feet go round a flat loop, the arms push and pull. */
function ellipticalPose(angle: number): Pose {
  const neck: Point = [43, 19];
  const hip: Point = [40, 40];
  const at = (a: number): Point => [42 + 9 * Math.cos(a), 68 + 3 * Math.sin(a)];
  const foot = at(angle);
  const foot2 = at(angle + Math.PI);
  const hand: Point = [55 + 3 * Math.cos(angle + Math.PI), 30];
  const hand2: Point = [55 + 3 * Math.cos(angle), 30];
  return {
    head: [44, 11],
    neck,
    hip,
    elbow: arm(neck, hand),
    hand,
    elbow2: arm(neck, hand2),
    hand2,
    knee: leg(hip, foot),
    foot,
    knee2: leg(hip, foot2),
    foot2,
  };
}

/** A step up the stairs machine: one foot on each step. */
function stairsPose(up: "near" | "far"): Pose {
  const neck: Point = [43, 19];
  const hip: Point = [40, 41];
  const high: Point = [52, 58];
  const low: Point = [40, 66];
  const foot = up === "near" ? high : low;
  const foot2 = up === "near" ? low : high;
  const hand: Point = [58, 31];
  return {
    head: [45, 11],
    neck,
    hip,
    elbow: arm(neck, hand),
    hand,
    knee: leg(hip, foot),
    foot,
    knee2: leg(hip, foot2),
    foot2,
  };
}

/** A stride on the curved treadmill: leaning in, pushing the belt back. */
function curvedRunPose(ahead: boolean): Pose {
  const front = { knee: [53, 54] as Point, foot: [56, 68] as Point };
  const back = { knee: [36, 57] as Point, foot: [24, 66] as Point };
  const armFront = { elbow: [51, 30] as Point, hand: [59, 23] as Point };
  const armBack = { elbow: [37, 31] as Point, hand: [39, 42] as Point };
  const near = ahead ? front : back;
  const far = ahead ? back : front;
  const nearArm = ahead ? armBack : armFront;
  const farArm = ahead ? armFront : armBack;
  return {
    head: [50, 15],
    neck: [47, 22],
    hip: [41, 44],
    elbow: nearArm.elbow,
    hand: nearArm.hand,
    knee: near.knee,
    foot: near.foot,
    elbow2: farArm.elbow,
    hand2: farArm.hand,
    knee2: far.knee,
    foot2: far.foot,
  };
}

/** The hands of a seated machine at `hand`, the body sitting upright. */
function uprightPose(hand: Point, armSide: 1 | -1 = -1): Pose {
  return pose(UPRIGHT.head, UPRIGHT.neck, UPRIGHT.hip, hand, UPRIGHT_FOOT, {
    armSide,
  });
}

export const MOVE_VARIANTS: Readonly<Record<string, Move>> = {
  // ── Curls ─────────────────────────────────────────────────────────────
  barbell_curl: {
    poses: [STAND, { ...STAND, head: [39, 13], neck: [39, 21], ...CURLED }],
    load: { at: "hand", kind: "plate" },
  },
  hammer_curl: {
    // From the front, one arm after the other.
    poses: [
      {
        ...FRONT_STAND,
        elbow: [35, 32],
        hand: [35, 24],
        elbow2: [45, 32],
        hand2: [46, 43],
      },
      {
        ...FRONT_STAND,
        elbow: [35, 32],
        hand: [34, 43],
        elbow2: [45, 32],
        hand2: [45, 24],
      },
    ],
    front: true,
    load: { at: "hand", kind: "dumbbell" },
  },
  preacher_curl: {
    poses: [
      pose([40, 26], [38, 34], [33, 56], [54, 51], [46, 73]),
      pose([40, 26], [38, 34], [33, 56], [45, 32], [46, 73]),
    ].map((p) => ({ ...p, elbow: [47, 42] as Point })),
    props: [[41, 39, 51, 48], [51, 48, 51, 74], ...STOOL],
    load: { at: "hand", kind: "plate" },
  },
  cable_curl: {
    poses: [STAND, { ...STAND, ...CURLED }],
    props: [
      [66, 6, 66, 74],
      [62, 70, 66, 70],
    ],
    load: { at: "hand", kind: "handle" },
  },
  biceps_curl_machine: {
    poses: [
      pose([35, 26], [34, 34], [32, 56], [55, 46], [46, 73]),
      pose([35, 26], [34, 34], [32, 56], [42, 29], [46, 73]),
    ].map((p) => ({ ...p, elbow: [45, 38] as Point })),
    props: [[36, 41, 51, 41], [49, 41, 49, 74], ...STOOL],
    load: { at: "hand", kind: "handle" },
  },

  // ── Bench presses ─────────────────────────────────────────────────────
  decline_bench_press: {
    poses: [
      pose([12, 60], [20, 58], [41, 51], [22, 36], [58, 57], { armSide: 1 }),
      pose([12, 60], [20, 58], [41, 51], [25, 49], [58, 57]),
    ],
    props: [
      [6, 63, 50, 54],
      [10, 62, 10, 74],
      [46, 55, 46, 74],
      [55, 59, 62, 59],
    ],
    load: { at: "hand", kind: "plate" },
  },
  dumbbell_bench_press: {
    poses: [
      {
        ...ON_BENCH,
        elbow: [21, 40],
        hand: [21, 29],
        elbow2: [24, 40],
        hand2: [25, 29],
      },
      {
        ...ON_BENCH,
        elbow: [29, 57],
        hand: [24, 47],
        elbow2: [31, 56],
        hand2: [27, 46],
      },
    ],
    props: FLAT_BENCH,
    load: { at: "hand", kind: "dumbbell" },
  },
  close_grip_bench_press: {
    // The elbows close to the body, towards the hips.
    poses: [
      { ...ON_BENCH, elbow: [22, 40], hand: [24, 29] },
      { ...ON_BENCH, elbow: [31, 51], hand: [27, 41] },
    ],
    props: FLAT_BENCH,
    load: { at: "hand", kind: "plate" },
  },

  // ── Squats ────────────────────────────────────────────────────────────
  front_squat: {
    // The bar on the front of the shoulders, the back straighter.
    poses: [
      {
        head: [40, 12],
        neck: [40, 20],
        hip: [40, 42],
        elbow: [51, 24],
        hand: [45, 19],
        knee: [41, 57],
        foot: [40, 73],
      },
      {
        head: [46, 30],
        neck: [44, 38],
        hip: [37, 58],
        elbow: [55, 41],
        hand: [49, 36],
        knee: [52, 62],
        foot: [40, 73],
      },
    ],
    load: { at: "hand", kind: "plate" },
  },
  smith_squat: {
    poses: [
      {
        head: [40, 12],
        neck: [40, 20],
        hip: [40, 42],
        elbow: [31, 30],
        hand: [33, 25],
        knee: [42, 57],
        foot: [43, 73],
      },
      {
        head: [52, 33],
        neck: [48, 40],
        hip: [36, 58],
        elbow: [38, 49],
        hand: [43, 41],
        knee: [53, 61],
        foot: [43, 73],
      },
    ],
    props: [
      [28, 2, 28, 74],
      [56, 2, 56, 74],
    ],
    load: { at: "hand", kind: "plate" },
  },
  hack_squat: {
    // Back on the sled, feet on the slanted plate.
    poses: [
      { ...pose([26, 16], [28, 24], [34, 46], [33, 22], [52, 69]), elbow: [28, 35] },
      { ...pose([30, 30], [32, 38], [38, 60], [37, 36], [52, 69]), elbow: [31, 49] },
    ],
    props: [
      [20, 12, 36, 74],
      [46, 74, 60, 64],
    ],
  },

  // ── Pull-ups ──────────────────────────────────────────────────────────
  chin_up: {
    // Palms in: the elbows come up in front of the body.
    poses: [
      {
        head: [39, 18],
        neck: [41, 26],
        hip: [41, 48],
        elbow: [45, 15],
        hand: [45, 4],
        knee: [42, 62],
        foot: [37, 74],
      },
      {
        head: [44, 6],
        neck: [42, 14],
        hip: [41, 36],
        elbow: [53, 15],
        hand: [45, 4],
        knee: [43, 51],
        foot: [39, 64],
      },
    ],
    props: [[20, 3, 62, 3]],
  },
  assisted_pull_up: {
    // Kneeling on the pad of the machine, the stack beside.
    poses: [
      {
        head: [39, 18],
        neck: [41, 26],
        hip: [41, 48],
        elbow: [44, 15],
        hand: [46, 4],
        knee: [42, 63],
        foot: [28, 64],
      },
      {
        head: [44, 8],
        neck: [42, 16],
        hip: [42, 38],
        elbow: [36, 13],
        hand: [46, 4],
        knee: [43, 53],
        foot: [29, 54],
      },
    ],
    props: [
      [20, 3, 62, 3],
      [26, 66, 48, 66],
      [64, 3, 64, 74],
      [70, 3, 70, 74],
    ],
  },

  // ── Rows ──────────────────────────────────────────────────────────────
  dumbbell_row: {
    // One knee and one hand on the bench, one arm rowing.
    poses: [
      {
        ...pose([58, 43], [50, 44], [28, 44], [51, 63], [30, 73]),
        knee2: [34, 56],
        foot2: [20, 56],
        elbow2: [55, 50],
        hand2: [54, 56],
      },
      {
        ...pose([58, 43], [50, 44], [28, 44], [44, 48], [30, 73]),
        elbow: [39, 40],
        knee2: [34, 56],
        foot2: [20, 56],
        elbow2: [55, 50],
        hand2: [54, 56],
      },
    ],
    props: [
      [16, 57, 60, 57],
      [20, 57, 20, 74],
      [56, 57, 56, 74],
    ],
    load: { at: "hand", kind: "dumbbell" },
  },
  t_bar_row: {
    // The chest on the slanted pad of the machine.
    poses: [
      pose([63, 32], [56, 36], [36, 48], [58, 58], [42, 73]),
      { ...pose([63, 32], [56, 36], [36, 48], [50, 44], [42, 73]), elbow: [46, 31] },
    ],
    props: [
      [38, 53, 60, 40],
      [44, 50, 44, 74],
    ],
    load: { at: "hand", kind: "plate" },
  },
  row_machine: {
    // The chest against the pad: only the arms move.
    poses: [uprightPose([58, 38], 1), { ...uprightPose([36, 42]), elbow: [26, 40] }],
    props: [[43, 32, 43, 52], [43, 52, 47, 74], ...STOOL],
    load: { at: "hand", kind: "handle" },
  },

  // ── Shoulder presses ──────────────────────────────────────────────────
  dumbbell_shoulder_press: {
    // Seated, seen from the front, both arms up.
    poses: [
      {
        head: [40, 20],
        neck: [40, 28],
        hip: [40, 50],
        elbow: [28, 32],
        hand: [28, 22],
        elbow2: [52, 32],
        hand2: [52, 22],
        knee: [34, 58],
        foot: [33, 73],
        knee2: [46, 58],
        foot2: [47, 73],
      },
      {
        head: [40, 20],
        neck: [40, 28],
        hip: [40, 50],
        elbow: [33, 17],
        hand: [36, 8],
        elbow2: [47, 17],
        hand2: [44, 8],
        knee: [34, 58],
        foot: [33, 73],
        knee2: [46, 58],
        foot2: [47, 73],
      },
    ],
    props: [
      [28, 53, 52, 53],
      [40, 53, 40, 74],
    ],
    front: true,
    load: { at: "hand", kind: "dumbbell" },
  },
  shoulder_press_machine: {
    poses: [
      {
        ...pose([33, 22], [33, 30], [34, 52], [40, 29], [49, 67]),
        elbow: [38, 40],
      },
      { ...pose([33, 22], [33, 30], [34, 52], [39, 8], [49, 67]), elbow: [37, 19] },
    ],
    props: [
      [29, 56, 47, 56],
      [29, 56, 27, 26],
      [38, 56, 38, 74],
    ],
    load: { at: "hand", kind: "handle" },
  },

  // ── Crunches ──────────────────────────────────────────────────────────
  ab_crunch_machine: {
    // Seated, the handles by the shoulders, curling forward.
    poses: [
      {
        ...pose([33, 22], [33, 30], [34, 52], [38, 26], [49, 67]),
        elbow: [44, 33],
      },
      {
        ...pose([48, 33], [42, 38], [34, 52], [46, 36], [49, 67]),
        elbow: [52, 44],
      },
    ],
    props: [
      [29, 56, 47, 56],
      [29, 56, 27, 26],
      [38, 56, 38, 74],
    ],
    load: { at: "hand", kind: "handle" },
  },
  cable_crunch: {
    // Kneeling under the pulley, the rope by the head, bending down.
    poses: [
      {
        head: [47, 28],
        neck: [44, 35],
        hip: [42, 57],
        elbow: [53, 42],
        hand: [48, 32],
        knee: [44, 72],
        foot: [30, 73],
      },
      {
        head: [62, 54],
        neck: [56, 50],
        hip: [42, 57],
        elbow: [62, 61],
        hand: [60, 53],
        knee: [44, 72],
        foot: [30, 73],
      },
    ],
    props: [[66, 4, 66, 74]],
    load: { at: "hand", kind: "handle" },
  },

  // ── Legs ──────────────────────────────────────────────────────────────
  bulgarian_split_squat: {
    // The back foot up on a bench.
    poses: [
      {
        ...pose([42, 13], [42, 21], [42, 43], [44, 44], [51, 73]),
        knee2: leg([42, 43], [20, 58]),
        foot2: [20, 58],
      },
      {
        ...pose([41, 26], [41, 34], [40, 56], [43, 57], [51, 73]),
        knee2: leg([40, 56], [20, 58]),
        foot2: [20, 58],
      },
    ],
    props: [
      [8, 60, 26, 60],
      [10, 60, 10, 74],
      [24, 60, 24, 74],
    ],
    load: { at: "hand", kind: "dumbbell" },
  },

  // ── Rear delts and triceps ────────────────────────────────────────────
  reverse_pec_deck: {
    // Seated, the chest on the pad, the arms opening back.
    poses: [
      { ...uprightPose([58, 35], 1), elbow: [47, 35] },
      { ...uprightPose([15, 32]), elbow: [25, 33] },
    ],
    props: [[42, 30, 42, 52], [42, 52, 46, 74], ...STOOL],
    load: { at: "hand", kind: "handle" },
  },
  triceps_machine: {
    // Seated, the elbows on the pad, pushing the handles down.
    poses: [
      { ...pose([35, 26], [34, 34], [32, 56], [44, 29], [46, 73]), elbow: [45, 40] },
      { ...pose([35, 26], [34, 34], [32, 56], [54, 49], [46, 73]), elbow: [45, 40] },
    ],
    props: [[38, 43, 51, 43], [49, 43, 49, 74], ...STOOL],
    load: { at: "hand", kind: "handle" },
  },

  // ── Cardio ────────────────────────────────────────────────────────────
  curved_treadmill: {
    poses: [curvedRunPose(true), curvedRunPose(false)],
    props: [
      [16, 68, 30, 74],
      [30, 74, 52, 74],
      [52, 74, 66, 68],
      [68, 28, 68, 74],
    ],
    seconds: 0.9,
  },
  spin_bike: {
    poses: QUARTERS.map((angle) => spinPose(angle)),
    props: [
      [29, 39, 38, 39],
      [34, 39, 44, 64],
      [44, 64, 64, 46],
      [64, 46, 68, 40],
      [44, 64, 44, 74],
    ],
    seconds: 1,
    steady: true,
  },
  recumbent_bike: {
    poses: QUARTERS.map((angle) => recumbentPose(angle)),
    props: [
      [20, 61, 40, 61],
      [20, 61, 16, 30],
      [30, 61, 30, 74],
      [40, 61, 54, 55],
      [54, 55, 54, 74],
    ],
    seconds: 1.4,
    steady: true,
  },
  air_bike: {
    poses: QUARTERS.map((angle) => airBikePose(angle)),
    props: [
      [29, 42, 38, 42],
      [34, 42, 42, 66],
      [42, 66, 62, 52],
      [62, 52, 62, 74],
      [56, 74, 70, 74],
    ],
    seconds: 1.2,
    steady: true,
  },
  elliptical: {
    poses: QUARTERS.map((angle) => ellipticalPose(angle)),
    props: [
      [30, 72, 56, 72],
      [58, 26, 52, 74],
    ],
    load: { at: "hand", kind: "handle" },
    seconds: 1.4,
    steady: true,
  },
  stair_climber: {
    poses: [stairsPose("near"), stairsPose("far")],
    props: [
      [34, 74, 34, 66],
      [34, 66, 46, 66],
      [46, 66, 46, 58],
      [46, 58, 58, 58],
      [58, 58, 58, 74],
      [58, 31, 66, 38],
    ],
    load: { at: "hand", kind: "handle" },
    seconds: 1.4,
  },
};
