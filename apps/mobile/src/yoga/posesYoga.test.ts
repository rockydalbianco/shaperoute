import {
  bones,
  BREATH_MAX_DEGREES,
  deepen,
  drift,
  grounding,
  LENGTH,
  type Point,
  type Pose,
  SEGMENTS,
  span,
  STAND,
} from "../stretch/poses";
import { YOGA_EXERCISES } from "./exercisesYoga";
import {
  BOAT,
  BOAT_BREATH,
  BOW,
  BOW_BREATH,
  CAMEL,
  CAMEL_BREATH,
  CHAIR,
  CHAIR_BREATH,
  COBRA,
  COBRA_BREATH,
  CROW,
  CROW_BREATH,
  DANCER,
  DANCER_BREATH,
  DOLPHIN,
  EASY_SEAT,
  FISH,
  FISH_BREATH,
  HAPPY_BABY,
  HAPPY_BABY_BREATH,
  HEAD_TO_KNEE,
  HEAD_TO_KNEE_BREATH,
  HERO,
  HIGH_LUNGE,
  HIGH_LUNGE_BREATH,
  LOCUST,
  LOCUST_BREATH,
  LOW_LUNGE,
  LOW_LUNGE_BREATH,
  LOW_PLANK,
  MOUNTAIN,
  PLANK,
  PUPPY,
  PUPPY_BREATH,
  PYRAMID,
  REVERSE_TABLE,
  STAFF,
  UPWARD_DOG,
  WARRIOR_ONE,
  WARRIOR_ONE_BREATH,
  WARRIOR_THREE,
  WARRIOR_THREE_BREATH,
} from "./posesYoga";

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

function apart(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** How far two directions are from each other, in degrees: 0 to 180. */
function turn(a: number, b: number): number {
  return Math.abs(((((a - b) % 360) + 540) % 360) - 180);
}

/** The poses drawn from the side: the others are in `posesYogaFront.test.tsx`. */
const sides = YOGA_EXERCISES.filter((exercise) => exercise.front === undefined);

describe("the yoga poses seen from the side, at rest and at the bottom of a breath", () => {
  it("are twenty-six, each with every segment and a breath of a few degrees", () => {
    expect(sides).toHaveLength(26);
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
        // Half a narrow phone is about half the figure's height.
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

describe("the yoga poses standing", () => {
  it("stand as the figure stands for the mountain", () => {
    expect(MOUNTAIN).toEqual(STAND);
    expect(MOUNTAIN).not.toBe(STAND);
  });

  it("sit back for the chair on two flat feet, the arms up, the feet still on a breath", () => {
    const deep = deepen(CHAIR, CHAIR_BREATH);
    for (const pose of [CHAIR, deep]) {
      const { footNear, forearmNear, head, shinNear, thighNear } = bones(pose);
      expect(above(pose, footNear.from.y)).toBeLessThan(ON);
      expect(above(pose, footNear.to.y)).toBeLessThan(ON);
      // The knees are forward of the feet, and the hip behind both.
      expect(thighNear.to.x).toBeGreaterThan(shinNear.to.x + 0.05);
      expect(shinNear.to.x).toBeGreaterThan(0.08);
      expect(forearmNear.to.y).toBeLessThan(head.to.y);
    }
    expect(grounding(CHAIR)).toBeLessThan(LEG - 0.1);
    expect(grounding(deep)).toBeLessThan(grounding(CHAIR));
    expect(bones(deep).shinNear.to.x).toBeCloseTo(bones(CHAIR).shinNear.to.x, 2);
  });

  it("step long for the first warrior and the high lunge: a knee over its ankle, the other leg straight", () => {
    for (const [pose, breath] of [
      [WARRIOR_ONE, WARRIOR_ONE_BREATH],
      [HIGH_LUNGE, HIGH_LUNGE_BREATH],
    ] as const) {
      const deep = deepen(pose, breath);
      for (const each of [pose, deep]) {
        const { footFar, footNear, forearmNear, head, shinNear, thighNear } =
          bones(each);
        expect(Math.abs(thighNear.to.x - shinNear.to.x)).toBeLessThan(0.01);
        expect(above(each, footNear.from.y)).toBeLessThan(ON);
        expect(above(each, footNear.to.y)).toBeLessThan(ON);
        expect(each.shinFar).toBeCloseTo(each.thighFar, 6);
        expect(footFar.from.x).toBeLessThan(-0.3);
        // The body upright, both hands above the head.
        expect(turn(each.torso, 180)).toBeLessThan(1);
        expect(forearmNear.to.y).toBeLessThan(head.to.y);
      }
      expect(grounding(deep)).toBeLessThan(grounding(pose));
    }
    // The warrior's back heel is down; the lunge is on its toes.
    const warrior = bones(WARRIOR_ONE).footFar;
    expect(above(WARRIOR_ONE, warrior.from.y)).toBeLessThan(ON);
    const lunge = bones(HIGH_LUNGE).footFar;
    expect(above(HIGH_LUNGE, lunge.to.y)).toBeLessThan(ON);
    expect(above(HIGH_LUNGE, lunge.from.y)).toBeGreaterThan(0.04);
  });

  it("kneel on the back knee for the low lunge, the front knee over its ankle, the arms up", () => {
    const deep = deepen(LOW_LUNGE, LOW_LUNGE_BREATH);
    for (const pose of [LOW_LUNGE, deep]) {
      const { footNear, forearmNear, head, shinFar, shinNear, thighFar, thighNear } =
        bones(pose);
      expect(above(pose, thighFar.to.y)).toBeLessThan(ON);
      expect(above(pose, shinFar.to.y)).toBeLessThan(ON);
      expect(shinFar.to.x).toBeLessThan(thighFar.to.x - 0.2);
      expect(above(pose, footNear.from.y)).toBeLessThan(ON);
      expect(Math.abs(thighNear.to.x - shinNear.to.x)).toBeLessThan(0.01);
      expect(forearmNear.to.y).toBeLessThan(head.to.y);
    }
    expect(grounding(deep)).toBeLessThan(grounding(LOW_LUNGE));
  });

  it("tip forward on one leg for the third warrior: the body and the other leg one level line", () => {
    const deep = deepen(WARRIOR_THREE, WARRIOR_THREE_BREATH);
    for (const pose of [WARRIOR_THREE, deep]) {
      const { footFar, head, shinNear, torso } = bones(pose);
      expect(grounding(pose)).toBeCloseTo(LEG, 6);
      expect(above(pose, footFar.from.y)).toBeLessThan(ON);
      expect(pose.shinNear).toBeCloseTo(pose.thighNear, 6);
      expect(Math.abs(torso.to.y)).toBeLessThan(0.06);
      expect(Math.abs(shinNear.to.y)).toBeLessThan(0.09);
      expect(head.to.x).toBeGreaterThan(0.35);
      expect(shinNear.to.x).toBeLessThan(-0.4);
    }
    expect(turn(WARRIOR_THREE.torso, WARRIOR_THREE.thighNear)).toBeGreaterThan(178);
    expect(bones(deep).shinNear.to.y).toBeLessThan(bones(WARRIOR_THREE).shinNear.to.y);
  });

  it("fold over the front leg for the pyramid: both legs straight, both feet flat, the hands down", () => {
    const { footFar, footNear, forearmFar, forearmNear, torso } = bones(PYRAMID);
    expect(PYRAMID.shinNear).toBe(PYRAMID.thighNear);
    expect(PYRAMID.shinFar).toBe(PYRAMID.thighFar);
    for (const foot of [footFar, footNear]) {
      expect(above(PYRAMID, foot.from.y)).toBeLessThan(ON);
      expect(above(PYRAMID, foot.to.y)).toBeLessThan(ON);
    }
    expect(footNear.from.x).toBeGreaterThan(0.1);
    expect(footFar.from.x).toBeLessThan(-0.1);
    // The chest is below the hip, and the hands by the front foot.
    expect(torso.to.y).toBeGreaterThan(0.1);
    for (const hand of [forearmFar.to, forearmNear.to]) {
      expect(above(PYRAMID, hand.y)).toBeLessThan(ON);
      expect(Math.abs(hand.x - footNear.from.x)).toBeLessThan(0.08);
    }
  });

  it("kick the back foot up into the hand for the dancer, the other arm forward and up", () => {
    const deep = deepen(DANCER, DANCER_BREATH);
    for (const pose of [DANCER, deep]) {
      const { footFar, forearmFar, forearmNear, head, shinNear } = bones(pose);
      expect(grounding(pose)).toBeCloseTo(LEG, 6);
      expect(above(pose, footFar.from.y)).toBeLessThan(ON);
      // The foot is behind and higher than the hip, and the hand is on it.
      expect(shinNear.to.x).toBeLessThan(-0.15);
      expect(shinNear.to.y).toBeLessThan(-0.05);
      expect(apart(forearmNear.to, shinNear.to)).toBeLessThan(HAND);
      expect(forearmFar.to.x).toBeGreaterThan(0.2);
      expect(forearmFar.to.y).toBeLessThan(head.to.y + 0.05);
    }
    expect(bones(deep).shinNear.to.y).toBeLessThan(bones(DANCER).shinNear.to.y);
    expect(bones(deep).torso.to.x).toBeGreaterThan(bones(DANCER).torso.to.x);
  });
});

describe("the yoga poses on hands and feet", () => {
  it("hold one line from the heels to the head for the plank and the low plank, hands and toes down", () => {
    for (const pose of [PLANK, LOW_PLANK]) {
      const { footNear, forearmFar, forearmNear } = bones(pose);
      expect(pose.shinNear).toBe(pose.thighNear);
      expect(turn(pose.torso, pose.thighNear)).toBeGreaterThan(179.9);
      expect(turn(pose.head, pose.torso)).toBeLessThan(5);
      expect(above(pose, footNear.to.y)).toBeLessThan(ON);
      expect(above(pose, footNear.from.y)).toBeGreaterThan(0.04);
      expect(above(pose, forearmNear.to.y)).toBeLessThan(ON);
      expect(above(pose, forearmFar.to.y)).toBeLessThan(ON);
    }
    // Straight arms for the plank; for the low one the elbows back along the
    // ribs and the forearms upright, the body closer to the floor.
    expect(PLANK.upperArmNear).toBe(0);
    expect(PLANK.forearmNear).toBe(0);
    expect(LOW_PLANK.upperArmNear).toBe(LOW_PLANK.thighNear);
    expect(LOW_PLANK.forearmNear).toBe(0);
    expect(grounding(LOW_PLANK)).toBeLessThan(grounding(PLANK) - 0.05);
  });

  it("lift the chest on bent arms for the cobra, the legs and the hands on the floor", () => {
    const deep = deepen(COBRA, COBRA_BREATH);
    for (const pose of [COBRA, deep]) {
      const { footNear, forearmNear, shinNear, torso } = bones(pose);
      expect(grounding(pose)).toBeLessThan(ON);
      expect(shinNear.to.x).toBeCloseTo(-LEG, 6);
      expect(footNear.to.y).toBeCloseTo(0, 6);
      expect(torso.to.y).toBeLessThan(-0.15);
      expect(Math.abs(forearmNear.to.y)).toBeLessThan(ON);
      // Under the shoulders, and the elbows still bent.
      expect(Math.abs(forearmNear.to.x - torso.to.x)).toBeLessThan(0.06);
      expect(turn(pose.upperArmNear, pose.forearmNear)).toBeGreaterThan(30);
    }
    expect(bones(deep).torso.to.y).toBeLessThan(bones(COBRA).torso.to.y);
    expect(bones(deep).forearmNear.to.x).toBeCloseTo(bones(COBRA).forearmNear.to.x, 2);
    // It slides forward so the feet stay on the screen.
    expect(drift(COBRA)).toBeLessThan(0);
  });

  it("press up on straight arms for the upward dog, the thighs off the floor", () => {
    const { footNear, forearmNear, head, thighNear, torso } = bones(UPWARD_DOG);
    expect(UPWARD_DOG.upperArmNear).toBe(0);
    expect(UPWARD_DOG.forearmNear).toBe(0);
    expect(above(UPWARD_DOG, forearmNear.to.y)).toBeLessThan(ON);
    expect(above(UPWARD_DOG, footNear.from.y)).toBeLessThan(ON);
    expect(above(UPWARD_DOG, footNear.to.y)).toBeLessThan(ON);
    // The hip and the knees are above the floor; the cobra's are on it.
    expect(grounding(UPWARD_DOG)).toBeGreaterThan(0.05);
    expect(above(UPWARD_DOG, thighNear.to.y)).toBeGreaterThan(0.03);
    expect(head.to.y).toBeLessThan(torso.to.y - 0.1);
    expect(torso.to.y).toBeLessThan(bones(COBRA).torso.to.y);
  });

  it("put forearms and feet on the floor for the dolphin, the hip the highest point", () => {
    const all = bones(DOLPHIN);
    for (const bone of Object.values(all)) {
      expect(bone.to.y).toBeGreaterThan(-0.001);
    }
    expect(DOLPHIN.upperArmNear).toBe(DOLPHIN.torso);
    expect(DOLPHIN.forearmNear).toBe(90);
    expect(DOLPHIN.shinNear).toBe(DOLPHIN.thighNear);
    for (const y of [
      all.upperArmNear.to.y,
      all.forearmNear.to.y,
      all.footNear.from.y,
      all.footNear.to.y,
    ]) {
      expect(above(DOLPHIN, y)).toBeLessThan(ON);
    }
    expect(grounding(DOLPHIN)).toBeGreaterThan(0.35);
    expect(all.footNear.from.x).toBeLessThan(-0.2);
    expect(all.forearmNear.to.x).toBeGreaterThan(0.25);
  });

  it("walk the hands far forward for the puppy, the hips over the knees, the chest low", () => {
    const deep = deepen(PUPPY, PUPPY_BREATH);
    for (const pose of [PUPPY, deep]) {
      const { forearmNear, shinNear, thighNear, torso } = bones(pose);
      expect(thighNear.to.x).toBeCloseTo(0, 6);
      expect(above(pose, thighNear.to.y)).toBeLessThan(ON);
      expect(above(pose, shinNear.to.y)).toBeLessThan(ON);
      expect(above(pose, forearmNear.to.y)).toBeLessThan(ON);
      expect(forearmNear.to.x).toBeGreaterThan(0.45);
      expect(torso.to.y).toBeGreaterThan(0.1);
      // The arms are long: no bend at the elbow.
      expect(pose.forearmNear).toBeCloseTo(pose.upperArmNear, 6);
    }
    expect(bones(deep).torso.to.y).toBeGreaterThan(bones(PUPPY).torso.to.y);
    expect(drift(PUPPY)).toBeGreaterThan(0);
  });

  it("balance on the hands for the crow: the knees on the upper arms, both feet off the floor", () => {
    for (const pose of [CROW, deepen(CROW, CROW_BREATH)]) {
      const { footNear, forearmNear, thighNear, torso, upperArmNear } = bones(pose);
      expect(above(pose, forearmNear.to.y)).toBeLessThan(ON);
      expect(above(pose, footNear.from.y)).toBeGreaterThan(0.04);
      expect(above(pose, footNear.to.y)).toBeGreaterThan(0.04);
      expect(apart(thighNear.to, upperArmNear.to)).toBeLessThan(HAND);
      // Tipped forward: the shoulders ahead of the hands, the elbows bent.
      expect(torso.to.x).toBeGreaterThan(forearmNear.to.x);
      expect(turn(pose.upperArmNear, pose.forearmNear)).toBeGreaterThan(30);
    }
    expect(Object.keys(CROW_BREATH).sort()).toEqual([
      "footFar",
      "footNear",
      "shinFar",
      "shinNear",
    ]);
  });
});

describe("the yoga poses lying on the belly and kneeling", () => {
  it("lift everything but the hip for the locust, a little more on a breath", () => {
    const deep = deepen(LOCUST, LOCUST_BREATH);
    for (const pose of [LOCUST, deep]) {
      const { footNear, forearmNear, head, shinNear, torso } = bones(pose);
      expect(grounding(pose)).toBe(0);
      expect(torso.to.y).toBeLessThan(-0.08);
      expect(head.to.y).toBeLessThan(torso.to.y);
      expect(shinNear.to.y).toBeLessThan(-0.05);
      expect(footNear.to.x).toBeLessThan(-0.45);
      // The hands are back by the hips, off the floor.
      expect(forearmNear.to.y).toBeLessThan(-0.02);
      expect(Math.abs(forearmNear.to.x)).toBeLessThan(0.1);
    }
    expect(bones(deep).torso.to.y).toBeLessThan(bones(LOCUST).torso.to.y);
    expect(bones(deep).shinNear.to.y).toBeLessThan(bones(LOCUST).shinNear.to.y);
  });

  it("hold both ankles for the bow, the chest and the thighs off the floor", () => {
    const deep = deepen(BOW, BOW_BREATH);
    for (const pose of [BOW, deep]) {
      const { forearmFar, forearmNear, shinFar, shinNear, thighNear, torso } =
        bones(pose);
      expect(grounding(pose)).toBe(0);
      expect(apart(forearmNear.to, shinNear.to)).toBeLessThan(HAND);
      expect(apart(forearmFar.to, shinFar.to)).toBeLessThan(HAND);
      expect(torso.to.y).toBeLessThan(-0.15);
      expect(thighNear.to.y).toBeLessThan(-0.02);
      expect(thighNear.to.x).toBeLessThan(-0.2);
      // The feet are up, higher than the knees.
      expect(shinNear.to.y).toBeLessThan(thighNear.to.y - 0.1);
    }
    expect(bones(deep).torso.to.y).toBeLessThan(bones(BOW).torso.to.y);
    expect(bones(deep).thighNear.to.y).toBeLessThan(bones(BOW).thighNear.to.y);
  });

  it("kneel tall and lean back for the camel, the hands on the lower back", () => {
    const deep = deepen(CAMEL, CAMEL_BREATH);
    for (const pose of [CAMEL, deep]) {
      const { forearmNear, head, shinNear, thighNear, torso } = bones(pose);
      expect(above(pose, thighNear.to.y)).toBeLessThan(ON);
      expect(above(pose, shinNear.to.y)).toBeLessThan(ON);
      expect(shinNear.to.x).toBeLessThan(-0.2);
      expect(torso.to.x).toBeLessThan(-0.03);
      expect(head.to.y).toBeLessThan(-0.35);
      // Just behind the hip and above it.
      expect(Math.hypot(forearmNear.to.x, forearmNear.to.y)).toBeLessThan(0.12);
      expect(forearmNear.to.x).toBeLessThan(0);
    }
    expect(bones(deep).torso.to.x).toBeLessThan(bones(CAMEL).torso.to.x);
    expect(apart(bones(deep).forearmNear.to, bones(CAMEL).forearmNear.to)).toBeLessThan(
      ON,
    );
  });
});

describe("the yoga poses sitting", () => {
  it("sit tall on the floor for the easy seat, the staff and the hero", () => {
    for (const pose of [EASY_SEAT, STAFF, HERO]) {
      expect(pose.torso).toBe(180);
      expect(grounding(pose)).toBeLessThan(0.06);
      expect(bones(pose).head.to.y).toBeCloseTo(-(LENGTH.torso + LENGTH.head), 6);
    }
  });

  it("cross the legs for the easy seat: both feet back by the hip, the hands on the knees", () => {
    const { forearmFar, forearmNear, shinFar, shinNear, thighFar, thighNear } =
      bones(EASY_SEAT);
    for (const shin of [shinFar, shinNear]) {
      expect(Math.abs(shin.to.x)).toBeLessThan(0.05);
      expect(above(EASY_SEAT, shin.to.y)).toBeLessThan(ON);
    }
    expect(thighNear.to.x).toBeGreaterThan(0.2);
    // One knee shows behind the other, a little higher.
    expect(thighFar.to.y).toBeLessThan(thighNear.to.y - 0.04);
    expect(apart(forearmNear.to, thighNear.to)).toBeLessThan(0.07);
    expect(apart(forearmFar.to, thighFar.to)).toBeLessThan(0.07);
  });

  it("stretch both legs ahead for the staff, toes up, the hands by the hips", () => {
    const { footNear, forearmFar, forearmNear, shinFar, shinNear } = bones(STAFF);
    for (const shin of [shinFar, shinNear]) {
      expect(shin.to.x).toBeCloseTo(LEG, 6);
      expect(shin.to.y).toBeCloseTo(0, 6);
    }
    expect(footNear.to.y).toBeLessThan(-0.05);
    for (const hand of [forearmFar.to, forearmNear.to]) {
      expect(Math.abs(hand.y)).toBeLessThan(0.04);
      expect(hand.x).toBeLessThan(0);
      expect(hand.x).toBeGreaterThan(-0.12);
    }
  });

  it("sit back between the heels for the hero: knees forward, shins and feet flat behind them", () => {
    const { footNear, forearmNear, shinNear, thighNear } = bones(HERO);
    expect(thighNear.to.x).toBeGreaterThan(0.2);
    expect(above(HERO, thighNear.to.y)).toBeLessThan(ON);
    expect(above(HERO, shinNear.to.y)).toBeLessThan(ON);
    expect(above(HERO, footNear.to.y)).toBeLessThan(ON);
    expect(footNear.to.x).toBeLessThan(0);
    // The hands rest on the thighs, between the hip and the knee.
    expect(forearmNear.to.x).toBeGreaterThan(0.05);
    expect(forearmNear.to.x).toBeLessThan(thighNear.to.x);
    expect(Math.abs(forearmNear.to.y)).toBeLessThan(0.06);
  });

  it("balance on the seat for the boat: the body back, the legs straight and up, the arms level", () => {
    const deep = deepen(BOAT, BOAT_BREATH);
    for (const pose of [BOAT, deep]) {
      const { forearmNear, shinNear, torso, upperArmNear } = bones(pose);
      expect(grounding(pose)).toBe(0);
      expect(pose.shinNear).toBeCloseTo(pose.thighNear, 6);
      expect(shinNear.to.x).toBeGreaterThan(0.25);
      expect(shinNear.to.y).toBeLessThan(-0.25);
      expect(torso.to.x).toBeLessThan(-0.1);
      expect(torso.to.y).toBeLessThan(-0.2);
      expect(Math.abs(forearmNear.to.y - upperArmNear.from.y)).toBeLessThan(ON);
      expect(forearmNear.to.x).toBeGreaterThan(0.1);
    }
    expect(bones(deep).shinNear.to.y).toBeLessThan(bones(BOAT).shinNear.to.y);
  });

  it("fold over one straight leg for the head to knee, the other foot in by the hip", () => {
    const deep = deepen(HEAD_TO_KNEE, HEAD_TO_KNEE_BREATH);
    for (const pose of [HEAD_TO_KNEE, deep]) {
      const { footNear, forearmNear, head, shinFar, shinNear, torso } = bones(pose);
      expect(grounding(pose)).toBeLessThan(ON);
      expect(shinNear.to.x).toBeCloseTo(LEG, 6);
      expect(shinNear.to.y).toBeCloseTo(0, 6);
      expect(footNear.to.y).toBeLessThan(-0.05);
      expect(Math.abs(shinFar.to.x)).toBeLessThan(0.05);
      expect(torso.to.x).toBeGreaterThan(0.2);
      expect(head.to.y).toBeLessThan(-0.05);
      // The hands are at the foot.
      expect(apart(forearmNear.to, shinNear.to)).toBeLessThan(0.08);
    }
    expect(bones(deep).head.to.y).toBeGreaterThan(bones(HEAD_TO_KNEE).head.to.y);
  });

  it("face up on hands and feet for the reverse table, the hips level with the knees", () => {
    const { footNear, forearmFar, forearmNear, head, shinNear, thighNear, torso } =
      bones(REVERSE_TABLE);
    expect(above(REVERSE_TABLE, footNear.from.y)).toBeLessThan(ON);
    expect(above(REVERSE_TABLE, footNear.to.y)).toBeLessThan(ON);
    expect(thighNear.to.y).toBeCloseTo(0, 6);
    expect(shinNear.to.x).toBeCloseTo(thighNear.to.x, 6);
    // The shoulders are behind the hip, a little above it, the head beyond.
    expect(torso.to.x).toBeLessThan(-0.25);
    expect(torso.to.y).toBeLessThan(0);
    expect(head.to.x).toBeLessThan(torso.to.x - 0.1);
    for (const hand of [forearmFar.to, forearmNear.to]) {
      expect(above(REVERSE_TABLE, hand.y)).toBeLessThan(ON);
      expect(hand.x).toBeLessThan(-0.25);
    }
  });
});

describe("the yoga poses lying on the back", () => {
  it("hold both feet for the happy baby: the knees by the armpits, the shins upright", () => {
    const deep = deepen(HAPPY_BABY, HAPPY_BABY_BREATH);
    for (const pose of [HAPPY_BABY, deep]) {
      const { forearmFar, forearmNear, shinFar, shinNear, thighNear, torso } =
        bones(pose);
      expect(grounding(pose)).toBeLessThan(ON);
      expect(torso.to.x).toBeCloseTo(-LENGTH.torso, 6);
      expect(torso.to.y).toBeCloseTo(0, 6);
      expect(thighNear.to.x).toBeLessThan(-0.2);
      expect(pose.shinNear).toBe(180);
      expect(shinNear.to.y).toBeLessThan(thighNear.to.y - 0.2);
      expect(apart(forearmNear.to, shinNear.to)).toBeLessThan(HAND);
      expect(apart(forearmFar.to, shinFar.to)).toBeLessThan(HAND);
    }
    // On a breath the knees come down toward the floor.
    expect(bones(deep).thighNear.to.y).toBeGreaterThan(
      bones(HAPPY_BABY).thighNear.to.y,
    );
  });

  it("come up on the elbows for the fish: the chest lifted, the forearms flat, the head tipped back", () => {
    const deep = deepen(FISH, FISH_BREATH);
    for (const pose of [FISH, deep]) {
      const { forearmNear, head, shinNear, torso, upperArmNear } = bones(pose);
      expect(grounding(pose)).toBeLessThan(ON);
      expect(shinNear.to.x).toBeCloseTo(LEG, 6);
      expect(shinNear.to.y).toBeCloseTo(0, 6);
      expect(torso.to.y).toBeLessThan(-0.1);
      expect(Math.abs(upperArmNear.to.y)).toBeLessThan(ON);
      expect(pose.forearmNear).toBe(90);
      // The hands are by the hips, and the weight on the forearms.
      expect(Math.abs(forearmNear.to.x)).toBeLessThan(0.08);
      // The top of the head goes back and down, and stays off the floor.
      expect(head.to.y).toBeGreaterThan(torso.to.y);
      expect(head.to.x).toBeLessThan(torso.to.x);
      expect(head.to.y).toBeLessThan(-0.03);
    }
    expect(bones(deep).torso.to.y).toBeLessThan(bones(FISH).torso.to.y);
  });
});
