import { YOGA_ON } from "../yoga/yogaOn";
import { ALL_EXERCISES } from "./allExercises";
import { CATEGORIES } from "./categories";
import { goodFor } from "./goodFor";

describe("what an exercise is good for", () => {
  it("is the categories that have it, the body's areas first", () => {
    expect(goodFor("hipFlexor", false).slice(0, 3)).toEqual([
      "hips",
      "afterSitting",
      "afterTravel",
    ]);
    expect(goodFor("hipFlexor", false)).toContain("running_after");
    expect(goodFor("hipFlexor", false)).toContain("splits");
    expect(goodFor("frog", false)).toEqual(["hips", "splits"]);
    // In the catalog's order.
    const order = CATEGORIES.map((category) => category.key);
    const found = goodFor("hipCircles", false).map((key) => order.indexOf(key));
    expect([...found].sort((a, b) => a - b)).toEqual(found);
  });

  it("is something for every exercise, nothing for one there is not", () => {
    for (const exercise of ALL_EXERCISES) {
      expect(goodFor(exercise.key, true).length).toBeGreaterThan(0);
    }
    expect(goodFor("nothing")).toEqual([]);
    expect(goodFor("nothing", true)).toEqual([]);
  });

  it("with yoga on, adds the goals of yoga after the categories (TASK-531 part B3)", () => {
    // A yoga pose no stretching category has: its goals alone.
    expect(goodFor("crow", true)).toEqual(["yoga_strength", "yoga_balancing"]);
    // A stretch that is a yoga pose too: its categories first.
    expect(goodFor("frog", true)).toEqual(["hips", "splits", "yoga_flexibility"]);
    // «Back care» and «Relax» are not said twice.
    const child = goodFor("child", true);
    expect(child).toContain("backCare");
    expect(child).toContain("relax");
    expect(child).not.toContain("yoga_backCare");
    expect(child).not.toContain("yoga_relax");
    expect(goodFor("happyBaby", true)).toEqual([
      "yoga_flexibility",
      "yoga_relax",
      "yoga_backCare",
    ]);
  });

  it("with yoga off, says only the categories: nothing of the goals", () => {
    for (const exercise of ALL_EXERCISES) {
      const categories = CATEGORIES.filter((category) =>
        category.exercises.includes(exercise.key),
      ).map((category) => category.key);
      expect(goodFor(exercise.key, false)).toEqual(categories);
    }
    expect(goodFor("crow", false)).toEqual([]);
  });

  it("is on since part B4, in Stretching too (the user's «Sì, va bene»)", () => {
    expect(YOGA_ON).toBe(true);
    // Cat-cow, on the page of «Lower back»: Relax and Energy after its
    // categories, as the user saw it on 2026-12-03.
    expect(goodFor("catCow").slice(-2)).toEqual(["yoga_relax", "yoga_energy"]);
    for (const exercise of ALL_EXERCISES) {
      expect(goodFor(exercise.key)).toEqual(goodFor(exercise.key, true));
    }
  });
});
