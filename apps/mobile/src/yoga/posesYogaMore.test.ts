import {
  bones,
  BREATH_MAX_DEGREES,
  deepen,
  drift,
  grounding,
  LENGTH,
  type Pose,
  SEGMENTS,
  span,
} from "../stretch/poses";
import { YOGA_MORE_EXERCISES } from "./exercisesYogaMore";
import { COBRA, EASY_SEAT } from "./posesYoga";
import {
  BABY_COBRA,
  FIRE_LOG,
  GARLAND_TWIST,
  HALF_LOTUS,
  HEADSTAND_PREP,
  LION,
  PLOW,
  RECLINED_HERO,
  SEATED_CAT_COW,
  SEATED_CAT_COW_BREATH,
  SUPPORTED_SHOULDERSTAND,
  CROCODILE,
  EIGHT_POINTS,
  FOREARM_PLANK,
  HALF_BOAT,
  HALF_CAMEL,
  HAND_TO_BIG_TOE,
  RABBIT,
  REVOLVED_HALF_MOON,
  REVOLVED_SIDE_ANGLE,
  REVOLVED_TRIANGLE,
  SIDE_CROW,
  STANDING_SPLIT,
  SUPPORTED_BRIDGE,
  SUPPORTED_FISH,
  THREE_LEGGED_DOG,
  THUNDERBOLT,
  TIGER,
  UPWARD_PLANK,
  WHEEL,
} from "./posesYogaMore";

const LEG = LENGTH.thighFar + LENGTH.shinFar;
/** How close to the floor counts as on it, in shares of the height. */
const ON = 0.02;
/**
 * How close a hand counts as there. `bones` hangs the arms from the neck;
 * drawn, the shoulder is a little lower, and a hand is placed for that.
 */
const HAND = 0.05;

/** How far above the floor a point at `y` is, in `pose`. */
function above(pose: Pose, y: number): number {
  return grounding(pose) - y;
}

/** The poses TASK-584 draws from the side; the others are seen from the front. */
const sides = YOGA_MORE_EXERCISES.filter((exercise) => exercise.front === undefined);

describe("the yoga poses of TASK-584 seen from the side", () => {
  it("are thirty-nine, each with every segment and a breath of a few degrees", () => {
    expect(sides).toHaveLength(39);
    for (const exercise of sides) {
      for (const segment of SEGMENTS) {
        expect(typeof exercise.pose[segment]).toBe("number");
      }
      const turns = Object.values(exercise.breath ?? {});
      expect(turns.length).toBeGreaterThan(0);
      for (const degrees of turns) {
        expect(Math.abs(degrees ?? 0)).toBeGreaterThan(0);
        expect(Math.abs(degrees ?? 0)).toBeLessThanOrEqual(BREATH_MAX_DEGREES);
      }
    }
  });

  it("stand on the floor, never below it, and fit the box", () => {
    for (const exercise of sides) {
      const deep = deepen(exercise.pose, exercise.breath ?? {});
      for (const pose of [exercise.pose, deep]) {
        const { back, front } = span(pose);
        expect(front - back).toBeLessThan(1.1);
        expect({ key: exercise.key, ok: grounding(pose) <= LEG + 0.001 }).toEqual({
          key: exercise.key,
          ok: true,
        });
      }
      // A breath leaves the hip about where it is.
      expect(Math.abs(grounding(deep) - grounding(exercise.pose))).toBeLessThan(0.05);
    }
  });

  it("stay whole on a narrow phone, sliding when they reach far", () => {
    for (const exercise of sides) {
      const slid = drift(exercise.pose);
      for (const pose of [
        exercise.pose,
        deepen(exercise.pose, exercise.breath ?? {}),
      ]) {
        const { back, front } = span(pose);
        expect({ key: exercise.key, ok: front - slid < 0.48 }).toEqual({
          key: exercise.key,
          ok: true,
        });
        expect({ key: exercise.key, ok: back - slid > -0.48 }).toEqual({
          key: exercise.key,
          ok: true,
        });
      }
    }
  });
});

describe("the yoga poses of TASK-584, one by one", () => {
  it("put a hand on the floor for the revolved triangle, side angle and half moon, the other arm up", () => {
    for (const pose of [REVOLVED_TRIANGLE, REVOLVED_SIDE_ANGLE, REVOLVED_HALF_MOON]) {
      const { forearmFar, forearmNear, head } = bones(pose);
      expect(above(pose, forearmNear.to.y)).toBeLessThan(HAND);
      expect(forearmFar.to.y).toBeLessThan(head.to.y);
    }
  });

  it("stand on one straight leg for the split, the big toe and the half moon", () => {
    for (const pose of [STANDING_SPLIT, HAND_TO_BIG_TOE, REVOLVED_HALF_MOON]) {
      expect(pose.thighFar).toBe(0);
      expect(pose.shinFar).toBe(0);
      expect(grounding(pose)).toBeCloseTo(LEG, 3);
      expect(above(pose, bones(pose).footFar.from.y)).toBeLessThan(ON);
    }
    // The split's leg goes higher than the hip; the half moon's about level.
    expect(bones(STANDING_SPLIT).shinNear.to.y).toBeLessThan(-0.1);
    // The big toe's leg goes forward, straight.
    expect(HAND_TO_BIG_TOE.shinNear).toBe(HAND_TO_BIG_TOE.thighNear);
    expect(bones(HAND_TO_BIG_TOE).shinNear.to.x).toBeGreaterThan(0.4);
  });

  it("reach an arm forward and the other leg back for the tiger, a knee and a hand down", () => {
    const { forearmFar, forearmNear, shinFar, shinNear, thighFar } = bones(TIGER);
    expect(above(TIGER, thighFar.to.y)).toBeLessThan(ON);
    expect(above(TIGER, forearmFar.to.y)).toBeLessThan(ON);
    expect(forearmNear.to.x).toBeGreaterThan(0.3);
    expect(shinNear.to.x).toBeLessThan(-0.3);
    expect(shinFar.to.x).toBeLessThan(thighFar.to.x);
  });

  it("sit on the heels for the thunderbolt, the back tall, the hands on the thighs", () => {
    const { forearmFar, forearmNear, shinNear, thighNear } = bones(THUNDERBOLT);
    expect(THUNDERBOLT.torso).toBe(180);
    expect(above(THUNDERBOLT, shinNear.to.y)).toBeLessThan(ON);
    expect(above(THUNDERBOLT, thighNear.to.y)).toBeLessThan(HAND);
    for (const hand of [forearmFar.to, forearmNear.to]) {
      expect(Math.abs(hand.y)).toBeLessThan(0.05);
      expect(hand.x).toBeGreaterThan(0.05);
    }
  });

  it("kneel for the half camel and the rabbit, the shins on the floor", () => {
    for (const pose of [HALF_CAMEL, RABBIT]) {
      const { shinFar, shinNear } = bones(pose);
      expect(above(pose, shinFar.to.y)).toBeLessThan(ON);
      expect(above(pose, shinNear.to.y)).toBeLessThan(ON);
    }
    // The camel leans back; the rabbit's head goes down to the floor.
    expect(bones(HALF_CAMEL).torso.to.x).toBeLessThan(0);
    expect(above(RABBIT, bones(RABBIT).head.to.y)).toBeLessThan(HAND);
  });

  it("lift a leg behind the downward dog, higher than the hip", () => {
    const { footFar, forearmNear, shinNear } = bones(THREE_LEGGED_DOG);
    expect(above(THREE_LEGGED_DOG, forearmNear.to.y)).toBeLessThan(ON);
    expect(above(THREE_LEGGED_DOG, footFar.from.y)).toBeLessThan(ON);
    expect(shinNear.to.y).toBeLessThan(-0.1);
  });

  it("hold the body in one line on the forearms, the toes down, for the forearm plank", () => {
    const { footNear, forearmFar, forearmNear } = bones(FOREARM_PLANK);
    expect(above(FOREARM_PLANK, forearmFar.to.y)).toBeLessThan(ON);
    expect(above(FOREARM_PLANK, forearmNear.to.y)).toBeLessThan(ON);
    expect(above(FOREARM_PLANK, footNear.to.y)).toBeLessThan(ON);
    expect(FOREARM_PLANK.shinNear).toBe(FOREARM_PLANK.thighNear);
    expect(FOREARM_PLANK.upperArmNear).toBe(0);
  });

  it("lower knees, chest and chin for the eight points, the hips up", () => {
    const { head, thighNear, torso } = bones(EIGHT_POINTS);
    expect(above(EIGHT_POINTS, thighNear.to.y)).toBeLessThan(ON);
    expect(above(EIGHT_POINTS, torso.to.y)).toBeLessThan(HAND + 0.05);
    expect(above(EIGHT_POINTS, head.to.y)).toBeLessThan(HAND + 0.05);
    expect(above(EIGHT_POINTS, 0)).toBeGreaterThan(0.1);
  });

  it("lift the hips into one line on the hands and heels for the upward plank", () => {
    const { forearmNear, shinNear } = bones(UPWARD_PLANK);
    expect(above(UPWARD_PLANK, forearmNear.to.y)).toBeLessThan(HAND);
    expect(above(UPWARD_PLANK, shinNear.to.y)).toBeLessThan(ON);
    expect(UPWARD_PLANK.shinNear).toBe(UPWARD_PLANK.thighNear);
    expect(UPWARD_PLANK.forearmNear).toBe(UPWARD_PLANK.upperArmNear);
    expect(above(UPWARD_PLANK, 0)).toBeGreaterThan(0.15);
  });

  it("sit with the feet off the floor and the shins level for the half boat", () => {
    const { footNear, shinNear } = bones(HALF_BOAT);
    expect(above(HALF_BOAT, 0)).toBeLessThan(ON);
    expect(above(HALF_BOAT, footNear.to.y)).toBeGreaterThan(0.1);
    expect(Math.abs(shinNear.to.y - shinNear.from.y)).toBeLessThan(0.03);
  });

  it("balance on the hands with the feet off the floor for the side crow", () => {
    const { footNear, forearmNear, shinNear } = bones(SIDE_CROW);
    expect(above(SIDE_CROW, forearmNear.to.y)).toBeLessThan(ON);
    expect(above(SIDE_CROW, shinNear.to.y)).toBeGreaterThan(0.05);
    expect(above(SIDE_CROW, footNear.to.y)).toBeGreaterThan(0.05);
  });

  it("lie on the belly, the legs flat, for the baby cobra and the crocodile; only the cobra lifts the chest", () => {
    for (const pose of [BABY_COBRA, CROCODILE]) {
      const { shinNear, thighNear } = bones(pose);
      expect(above(pose, thighNear.to.y)).toBeLessThan(ON);
      expect(above(pose, shinNear.to.y)).toBeLessThan(ON);
    }
    // Clearly higher than the crocodile, still lower than the full cobra.
    expect(above(BABY_COBRA, bones(BABY_COBRA).head.to.y)).toBeGreaterThan(
      above(CROCODILE, bones(CROCODILE).head.to.y) + 0.12,
    );
    expect(BABY_COBRA.torso).toBeLessThan(COBRA.torso);
    expect(above(BABY_COBRA, bones(BABY_COBRA).forearmNear.to.y)).toBeLessThan(HAND);
  });

  it("rest the shoulders down and the hips up on a block for the supported bridge, the feet flat", () => {
    const { shinNear, torso } = bones(SUPPORTED_BRIDGE);
    expect(above(SUPPORTED_BRIDGE, shinNear.to.y)).toBeLessThan(ON);
    expect(above(SUPPORTED_BRIDGE, torso.to.y)).toBeLessThan(HAND);
    expect(above(SUPPORTED_BRIDGE, 0)).toBeGreaterThan(0.08);
  });

  it("lie back over a roll for the supported fish, the legs long, the head lower than the chest", () => {
    const { head, shinNear, torso } = bones(SUPPORTED_FISH);
    expect(above(SUPPORTED_FISH, shinNear.to.y)).toBeLessThan(ON);
    expect(above(SUPPORTED_FISH, 0)).toBeLessThan(ON);
    expect(above(SUPPORTED_FISH, head.to.y)).toBeLessThan(
      above(SUPPORTED_FISH, torso.to.y),
    );
  });

  it("arch up on hands and feet for the wheel, the hips highest", () => {
    const { forearmNear, shinNear } = bones(WHEEL);
    expect(above(WHEEL, forearmNear.to.y)).toBeLessThan(HAND);
    expect(above(WHEEL, shinNear.to.y)).toBeLessThan(ON);
    expect(above(WHEEL, 0)).toBeGreaterThan(0.3);
    expect(WHEEL.forearmNear).toBe(WHEEL.upperArmNear);
  });

  it("sit cross-legged for the seated cat-cow, the chest up, and round the back on the breath out", () => {
    expect(SEATED_CAT_COW.torso).toBeGreaterThan(180);
    expect(SEATED_CAT_COW.torso + (SEATED_CAT_COW_BREATH.torso ?? 0)).toBeLessThan(180);
    expect(SEATED_CAT_COW.thighNear).toBe(EASY_SEAT.thighNear);
    expect(SEATED_CAT_COW.shinNear).toBe(EASY_SEAT.shinNear);
  });

  it("sit on the heels for the lion, the hands to the knees, the head up", () => {
    const { forearmNear, shinNear, thighNear } = bones(LION);
    expect(above(LION, shinNear.to.y)).toBeLessThan(ON);
    expect(Math.abs(forearmNear.to.y - thighNear.to.y)).toBeLessThan(HAND);
    expect(LION.head).toBeGreaterThan(LION.torso);
  });

  it("sit on the floor for the fire log and the half lotus, the hands on the legs", () => {
    for (const pose of [FIRE_LOG, HALF_LOTUS]) {
      const { forearmNear, thighNear } = bones(pose);
      expect(above(pose, 0)).toBeLessThan(0.06);
      expect(Math.abs(forearmNear.to.y - thighNear.to.y)).toBeLessThan(HAND);
    }
    // The half lotus's near foot sits up on the far thigh, higher than in Easy seat.
    expect(bones(HALF_LOTUS).shinNear.to.y).toBeLessThan(
      bones(EASY_SEAT).shinNear.to.y,
    );
  });

  it("squat with the palms together for the garland twist, the feet flat", () => {
    const { footNear, forearmFar, forearmNear } = bones(GARLAND_TWIST);
    expect(above(GARLAND_TWIST, footNear.from.y)).toBeLessThan(ON);
    expect(
      Math.hypot(
        forearmFar.to.x - forearmNear.to.x,
        forearmFar.to.y - forearmNear.to.y,
      ),
    ).toBeLessThan(0.01);
  });

  it("lean back onto the forearms for the reclined hero, the knees down", () => {
    const { forearmNear, thighNear } = bones(RECLINED_HERO);
    expect(above(RECLINED_HERO, thighNear.to.y)).toBeLessThan(ON);
    expect(above(RECLINED_HERO, forearmNear.to.y)).toBeLessThan(ON);
    expect(RECLINED_HERO.torso).toBeLessThan(-90);
  });

  it("stand the body on the shoulders for the shoulderstand, and put the feet down behind the head for the plow", () => {
    const stand = bones(SUPPORTED_SHOULDERSTAND);
    expect(above(SUPPORTED_SHOULDERSTAND, stand.torso.to.y)).toBeLessThan(ON);
    expect(above(SUPPORTED_SHOULDERSTAND, stand.head.to.y)).toBeLessThan(ON);
    expect(SUPPORTED_SHOULDERSTAND.thighNear).toBe(180);
    expect(above(SUPPORTED_SHOULDERSTAND, stand.shinNear.to.y)).toBeGreaterThan(0.7);
    const plow = bones(PLOW);
    expect(above(PLOW, plow.torso.to.y)).toBeLessThan(ON);
    expect(above(PLOW, plow.shinNear.to.y)).toBeLessThan(ON);
    // The feet land beyond the head, on its side of the shoulders.
    expect(plow.shinNear.to.x).toBeGreaterThan(plow.head.to.x);
  });

  it("put the head down between the forearms for the headstand prep, the hips the highest point", () => {
    const { footNear, forearmNear, head } = bones(HEADSTAND_PREP);
    expect(above(HEADSTAND_PREP, head.to.y)).toBeLessThan(ON);
    expect(above(HEADSTAND_PREP, forearmNear.to.y)).toBeLessThan(ON);
    expect(above(HEADSTAND_PREP, footNear.from.y)).toBeLessThan(ON);
    expect(above(HEADSTAND_PREP, 0)).toBeGreaterThan(0.4);
  });
});
