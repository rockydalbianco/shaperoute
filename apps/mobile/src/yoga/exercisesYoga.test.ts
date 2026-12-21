import { ALL_EXERCISES, exerciseByKey, isMove } from "../stretch/allExercises";
import { STAND } from "../stretch/poses";
import { YOGA_EXERCISES } from "./exercisesYoga";
import { YOGA_MORE_EXERCISES } from "./exercisesYogaMore";

/**
 * The poses, their names and their lines as the user approved them on
 * 2026-12-02 (TASK-531 part A), in the order of that list. A word changed
 * here is a word the user has not read.
 */
const APPROVED: readonly (readonly [key: string, name: string, howTo: string])[] = [
  // Standing.
  [
    "mountain",
    "Mountain",
    "Stand tall, feet together, arms by your sides. Grow up through the top of your head.",
  ],
  [
    "chairPose",
    "Chair",
    "Bend your knees as if sitting back on a chair. Reach your arms up.",
  ],
  [
    "warrior1",
    "Warrior I",
    "Step one foot back and bend your front knee. Hips face forward, arms up.",
  ],
  [
    "warrior2",
    "Warrior II",
    "Feet wide, bend your front knee. Arms out level, look over your front hand.",
  ],
  [
    "warrior3",
    "Warrior III",
    "Stand on one leg and tip forward. Back leg and body in one line.",
  ],
  [
    "reverseWarrior",
    "Reverse warrior",
    "From warrior II, slide your back hand down the back leg. Reach your front arm up and back.",
  ],
  [
    "triangle",
    "Triangle",
    "Feet wide, both legs straight. Reach down to your front shin, other arm up.",
  ],
  [
    "sideAngle",
    "Extended side angle",
    "From warrior II, forearm on your front thigh. Reach your top arm over your ear.",
  ],
  [
    "pyramid",
    "Pyramid",
    "Take a short step back, both legs straight. Fold over your front leg with a long back.",
  ],
  [
    "lowLunge",
    "Low lunge",
    "Front knee over the ankle, back knee on the floor. Lift your chest, arms up.",
  ],
  [
    "highLunge",
    "High lunge",
    "Front knee bent, back leg straight, heel up. Reach your arms up.",
  ],
  [
    "goddess",
    "Goddess",
    "Feet wide, toes out. Bend your knees over your toes, elbows bent, palms forward.",
  ],
  [
    "tree",
    "Tree",
    "Stand on one leg, other foot on your calf or inner thigh, never on the knee. Hands together.",
  ],
  [
    "eagle",
    "Eagle",
    "Cross one thigh over the other and sink. Cross your arms, elbows up.",
  ],
  [
    "halfMoon",
    "Half moon",
    "Front hand on the floor, lift your back leg level. Open your chest to the side.",
  ],
  [
    "dancer",
    "Dancer",
    "Stand on one leg and hold the other foot behind you. Kick into your hand and tip forward.",
  ],
  // On the floor.
  [
    "plank",
    "Plank",
    "Hands under your shoulders, body in one line from head to heels. Keep your belly firm.",
  ],
  [
    "lowPlank",
    "Low plank",
    "From plank, lower halfway down. Elbows close to your ribs.",
  ],
  [
    "sidePlank",
    "Side plank",
    "From plank, turn onto one hand and the side of one foot. Top arm up.",
  ],
  [
    "cobra",
    "Cobra",
    "Lie on your belly, hands under your shoulders. Lift your chest, elbows soft.",
  ],
  [
    "upDog",
    "Upward dog",
    "From your belly, press up with straight arms. Thighs off the floor, chest forward.",
  ],
  [
    "locust",
    "Locust",
    "Lie on your belly, arms by your sides. Lift your chest, arms and legs.",
  ],
  [
    "bow",
    "Bow",
    "Lie on your belly and hold both ankles. Kick into your hands to lift chest and thighs.",
  ],
  [
    "camel",
    "Camel",
    "Kneel tall, hands on your lower back. Lift your chest and lean back gently.",
  ],
  [
    "dolphin",
    "Dolphin",
    "Forearms on the floor, hips up and back. Let your head hang between your arms.",
  ],
  [
    "puppy",
    "Puppy pose",
    "On all fours, walk your hands forward. Hips over your knees, chest toward the floor.",
  ],
  // Sitting.
  [
    "easySeat",
    "Easy seat",
    "Sit cross-legged, hands on your knees. Sit tall, shoulders soft.",
  ],
  [
    "staff",
    "Staff",
    "Sit with your legs straight ahead, hands by your hips. Sit tall, toes up.",
  ],
  ["boat", "Boat", "Sit, lean back and lift your legs. Arms forward, chest open."],
  [
    "headToKnee",
    "Head to knee",
    "One leg straight, other foot against your inner thigh. Fold over the straight leg.",
  ],
  [
    "cowFace",
    "Cow face",
    "Stack one knee over the other. One arm up, one down, hands meet behind your back.",
  ],
  [
    "hero",
    "Hero",
    "Kneel and sit back between your heels. Sit tall, hands on your thighs.",
  ],
  [
    "reverseTable",
    "Reverse table",
    "Sit, hands behind you, feet flat. Lift your hips level with your knees.",
  ],
  // Lying down.
  [
    "happyBaby",
    "Happy baby",
    "On your back, hold the outsides of your feet. Knees wide, toward your armpits.",
  ],
  [
    "reclinedButterfly",
    "Reclined butterfly",
    "On your back, soles together, knees fall open. Arms rest by your sides.",
  ],
  [
    "fish",
    "Fish",
    "On your back, forearms on the floor. Lift your chest; your weight stays on your forearms, not on your head.",
  ],
  // On the arms.
  [
    "crow",
    "Crow",
    "Squat, hands on the floor, knees on your upper arms. Tip forward until your feet lift.",
  ],
];

const keysWhere = (test: (exercise: (typeof YOGA_EXERCISES)[number]) => boolean) =>
  YOGA_EXERCISES.filter(test).map((exercise) => exercise.key);

describe("the yoga poses TASK-531 adds", () => {
  it("are the thirty-seven approved, with their names and lines word for word", () => {
    expect(YOGA_EXERCISES).toHaveLength(37);
    expect(
      YOGA_EXERCISES.map((exercise) => [exercise.key, exercise.name, exercise.howTo]),
    ).toEqual(APPROVED);
  });

  it("take no key, no name and no line of a stretching exercise, nor of each other", () => {
    // The poses TASK-584 adds check the same in `exercisesYogaMore.test.ts`.
    const stretching = ALL_EXERCISES.filter(
      (exercise) =>
        !YOGA_EXERCISES.includes(exercise) && !YOGA_MORE_EXERCISES.includes(exercise),
    );
    expect(stretching).toHaveLength(65);
    const keys = new Set(stretching.map((exercise) => exercise.key));
    const names = new Set(stretching.map((exercise) => exercise.name));
    const lines = new Set(stretching.map((exercise) => exercise.howTo));
    for (const exercise of YOGA_EXERCISES) {
      expect(keys.has(exercise.key)).toBe(false);
      expect(names.has(exercise.name)).toBe(false);
      expect(lines.has(exercise.howTo)).toBe(false);
    }
    for (const pick of ["key", "name", "howTo"] as const) {
      expect(new Set(YOGA_EXERCISES.map((exercise) => exercise[pick])).size).toBe(37);
    }
  });

  it("are among the app's exercises since part B3 gave them their practices", () => {
    // `stretch/goodFor.test.ts` wants every exercise of `ALL_EXERCISES` good
    // for something: `practices.test.ts` gives each of these a goal.
    for (const exercise of YOGA_EXERCISES) {
      expect(exerciseByKey(exercise.key)).toBe(exercise);
    }
  });

  it("have keys of letters and digits only, as a routine's name allows", () => {
    for (const exercise of YOGA_EXERCISES) {
      expect(exercise.key).toMatch(/^[a-z][A-Za-z0-9]*$/);
    }
  });

  it("are all held, with a pose and a breath; none is a movement", () => {
    for (const exercise of YOGA_EXERCISES) {
      expect(isMove(exercise)).toBe(false);
      expect(exercise.kind).toBeUndefined();
      expect(exercise.tempoMs).toBeUndefined();
      if (exercise.front === undefined) {
        expect(exercise.pose).not.toBe(STAND);
        expect(exercise.breath).toBeDefined();
        expect(exercise.frontBreath).toBeUndefined();
      } else {
        // Seen from the front, `pose` is the figure standing, for whoever
        // draws the side only.
        expect(exercise.pose).toBe(STAND);
        expect(exercise.breath).toBeUndefined();
        expect(exercise.frontBreath).toBeDefined();
      }
    }
  });

  it("are held one side at a time where the list says so", () => {
    expect(keysWhere((exercise) => exercise.sides)).toEqual([
      "warrior1",
      "warrior2",
      "warrior3",
      "reverseWarrior",
      "triangle",
      "sideAngle",
      "pyramid",
      "lowLunge",
      "highLunge",
      "tree",
      "eagle",
      "halfMoon",
      "dancer",
      "sidePlank",
      "headToKnee",
      "cowFace",
    ]);
  });

  it("keep seven for whoever asks «Intense»; the others are in every routine", () => {
    for (const exercise of YOGA_EXERCISES) {
      expect(["gentle", "intense"]).toContain(exercise.level);
    }
    expect(keysWhere((exercise) => exercise.level === "intense")).toEqual([
      "halfMoon",
      "dancer",
      "lowPlank",
      "sidePlank",
      "bow",
      "camel",
      "crow",
    ]);
  });

  it("are standing for fifteen and on the floor for the others, never on a chair", () => {
    for (const exercise of YOGA_EXERCISES) {
      expect(["standing", "floor"]).toContain(exercise.position);
    }
    // The sixteen of the list's «standing», less the low lunge: a knee is
    // on the floor, as for the hip flexor stretch.
    expect(keysWhere((exercise) => exercise.position === "standing")).toEqual([
      "mountain",
      "chairPose",
      "warrior1",
      "warrior2",
      "warrior3",
      "reverseWarrior",
      "triangle",
      "sideAngle",
      "pyramid",
      "highLunge",
      "goddess",
      "tree",
      "eagle",
      "halfMoon",
      "dancer",
    ]);
  });

  it("are held 20 seconds where they take strength or balance, a minute to rest, 30 otherwise", () => {
    for (const exercise of YOGA_EXERCISES) {
      expect([20, 30, 60]).toContain(exercise.seconds);
      if (exercise.level === "intense") {
        expect(exercise.seconds).toBe(20);
      }
    }
    expect(keysWhere((exercise) => exercise.seconds === 60)).toEqual([
      "easySeat",
      "reclinedButterfly",
    ]);
    expect(keysWhere((exercise) => exercise.seconds === 20)).toEqual([
      "chairPose",
      "warrior3",
      "reverseWarrior",
      "eagle",
      "halfMoon",
      "dancer",
      "plank",
      "lowPlank",
      "sidePlank",
      "cobra",
      "upDog",
      "locust",
      "bow",
      "camel",
      "boat",
      "reverseTable",
      "fish",
      "crow",
    ]);
  });

  it("say how in one or two short sentences", () => {
    for (const exercise of YOGA_EXERCISES) {
      expect(exercise.name.length).toBeGreaterThan(2);
      expect(exercise.howTo.length).toBeGreaterThan(20);
      // The longest is the fish, which says where the weight must not go.
      expect(exercise.howTo.length).toBeLessThan(110);
      expect(exercise.howTo.endsWith(".")).toBe(true);
    }
  });
});
