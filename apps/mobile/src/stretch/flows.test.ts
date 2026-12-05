import { exerciseByKey } from "./allExercises";
import { READY_S } from "./exercises";
import {
  BREATH_S,
  chainOf,
  flowSeconds,
  flowSession,
  flowSteps,
  isChained,
  posesOf,
  SUN_HALF,
} from "./flows";

// Sequences (TASK-531 part D, ADR-0426): approved poses one after the other,
// with no «Get ready» between them, a few breaths each.

describe("half a sun salutation", () => {
  it("is the approved poses only, there and back, Mountain to Mountain", () => {
    expect(SUN_HALF).toEqual([
      "mountain",
      "forwardFold",
      "lowLunge",
      "plank",
      "cobra",
      "downDog",
      "lowLunge",
      "forwardFold",
      "mountain",
    ]);
    for (const key of SUN_HALF) {
      expect([key, exerciseByKey(key) !== undefined]).toEqual([key, true]);
    }
  });
});

describe("the steps of a sequence", () => {
  it("are copies of the poses, one side each, held for their breaths", () => {
    const steps = flowSteps(SUN_HALF, 1, 3);
    expect(steps.map((step) => step.key)).toEqual(SUN_HALF);
    for (const step of steps) {
      expect(step.sides).toBe(false);
      expect(step.seconds).toBe(3 * BREATH_S);
      expect(isChained(step)).toBe(true);
    }
    // The poses themselves stay as they are.
    expect(exerciseByKey("lowLunge")?.sides).toBe(true);
    expect(isChained(exerciseByKey("lowLunge")!)).toBe(false);
    expect(chainOf(exerciseByKey("mountain")!)).toBeUndefined();
  });

  it("do Mountain once where two halves meet, the second half mirrored", () => {
    const steps = flowSteps(SUN_HALF, 2, 3);
    expect(steps.map((step) => step.key)).toEqual([...SUN_HALF, ...SUN_HALF.slice(1)]);
    expect(steps.map((step) => chainOf(step)?.side)).toEqual([
      ...Array(9).fill(0),
      ...Array(8).fill(1),
    ]);
    // Only the lunge has a side to say.
    expect(
      steps.filter((step) => chainOf(step)?.sided).map((step) => step.key),
    ).toEqual(["lowLunge", "lowLunge", "lowLunge", "lowLunge"]);
  });

  it("end a half on its last Mountain, and only there", () => {
    const steps = flowSteps(SUN_HALF, 4, 1);
    const ends = steps.flatMap((step, i) => (chainOf(step)?.ends ? [i] : []));
    expect(ends).toEqual([8, 16, 24, 32]);
    expect(ends.map((i) => steps[i].key)).toEqual(Array(4).fill("mountain"));
  });

  it("breathe in and out in turn when held one breath, Mountain in", () => {
    const steps = flowSteps(SUN_HALF, 2, 1);
    expect(steps.map((step) => chainOf(step)?.breath)).toEqual(
      steps.map((_, i) => (i % 2 === 0 ? "in" : "out")),
    );
    expect(
      steps.filter((step) => step.key === "mountain").map((s) => chainOf(s)?.breath),
    ).toEqual(["in", "in", "in"]);
    expect(chainOf(flowSteps(SUN_HALF, 1, 3)[0])?.breath).toBeNull();
  });

  it("last one «Get ready» and their breaths on the screen", () => {
    const steps = flowSteps(SUN_HALF, 2, 1);
    expect(flowSeconds(steps)).toBe(READY_S + 17 * BREATH_S);
  });
});

describe("a session of sun salutations", () => {
  it("fills about its minutes with an even number of halves", () => {
    const slow = flowSession(SUN_HALF, 10, 3);
    expect(slow.exercises.filter((step) => chainOf(step)?.ends)).toHaveLength(4);
    expect(slow.seconds).toBe(500);
    expect(slow.hold).toBe(15);
    const whole = flowSession(SUN_HALF, 10, 1);
    expect(whole.exercises.filter((step) => chainOf(step)?.ends)).toHaveLength(14);
    expect(whole.seconds).toBe(570);
    expect(whole.choice).toEqual({ minutes: 10, level: "gentle", where: "any" });
  });

  it("is two halves at least, both legs", () => {
    const short = flowSession(SUN_HALF, 1, 3);
    expect(short.exercises.filter((step) => chainOf(step)?.ends)).toHaveLength(2);
  });

  it("counts fewer halves than the server's 100 exercises", () => {
    const halves = flowSession(SUN_HALF, 10, 1).exercises.filter(
      (step) => chainOf(step)?.ends,
    );
    expect(halves.length).toBeLessThanOrEqual(100);
  });
});

describe("the poses a page lists", () => {
  it("are a sequence's once each, in the order they first come", () => {
    const steps = flowSession(SUN_HALF, 10, 1).exercises;
    expect(posesOf(steps).map((pose) => pose.key)).toEqual([
      "mountain",
      "forwardFold",
      "lowLunge",
      "plank",
      "cobra",
      "downDog",
    ]);
  });

  it("are any other session's as they are", () => {
    const plain = [exerciseByKey("mountain")!, exerciseByKey("mountain")!];
    expect(posesOf(plain)).toBe(plain);
  });
});
