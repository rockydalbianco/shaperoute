import { ALL_EXERCISES } from "./allExercises";
import { CATEGORIES } from "./categories";
import { goodFor } from "./goodFor";

/** The stretching categories that have `exercise`, in the catalog's order. */
function categoriesOf(exercise: string): string[] {
  return CATEGORIES.filter((category) => category.exercises.includes(exercise)).map(
    (category) => category.key,
  );
}

describe("what an exercise is good for", () => {
  it("is the categories that have it, the body's areas first", () => {
    expect(goodFor("hipFlexor").slice(0, 3)).toEqual([
      "hips",
      "afterSitting",
      "afterTravel",
    ]);
    expect(goodFor("hipFlexor")).toContain("running_after");
    expect(goodFor("hipFlexor")).toContain("splits");
    // In the catalog's order.
    const order = CATEGORIES.map((category) => category.key);
    const found = categoriesOf("hipCircles").map((key) => order.indexOf(key));
    expect([...found].sort((a, b) => a - b)).toEqual(found);
  });

  it("is something for every exercise, nothing for one there is not", () => {
    for (const exercise of ALL_EXERCISES) {
      expect(goodFor(exercise.key).length).toBeGreaterThan(0);
    }
    expect(goodFor("nothing")).toEqual([]);
  });

  it("starts with the categories, then the goals of yoga (TASK-531 part B3)", () => {
    for (const exercise of ALL_EXERCISES) {
      const categories = categoriesOf(exercise.key);
      expect(goodFor(exercise.key).slice(0, categories.length)).toEqual(categories);
    }
    // A yoga pose no stretching category has: its goals alone.
    expect(goodFor("crow")).toEqual(["yoga_strength", "yoga_balancing"]);
    // A stretch that is a yoga pose too: its categories first.
    expect(goodFor("frog")).toEqual(["hips", "splits", "yoga_flexibility"]);
    // «Back care» and «Relax» are not said twice.
    const child = goodFor("child");
    expect(child).toContain("backCare");
    expect(child).toContain("relax");
    expect(child).not.toContain("yoga_backCare");
    expect(child).not.toContain("yoga_relax");
    expect(goodFor("happyBaby")).toEqual([
      "yoga_flexibility",
      "yoga_relax",
      "yoga_backCare",
    ]);
  });

  it("says the goals in Stretching too (the user's «Sì, va bene»)", () => {
    // Cat-cow, on the page of «Lower back»: Relax and Energy after its
    // categories, as the user saw it on 2026-12-03.
    expect(goodFor("catCow").slice(-2)).toEqual(["yoga_relax", "yoga_energy"]);
  });
});
