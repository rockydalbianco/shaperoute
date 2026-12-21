import { ALL_EXERCISES, exerciseByKey, isMove } from "../stretch/allExercises";
import { STAND } from "../stretch/poses";
import { YOGA_EXERCISES } from "./exercisesYoga";
import { YOGA_MORE_EXERCISES } from "./exercisesYogaMore";

/**
 * The poses, their names and their lines as the user approved them on
 * 2026-12-07 (TASK-584 part A1, `out/yoga-corsi/v2/TESTI-A1.md`), in the
 * order of that list. A word changed here is a word the user has not read.
 */
const APPROVED: readonly (readonly [key: string, name: string, howTo: string])[] = [
  [
    "halfFold",
    "Half forward fold",
    "From a forward fold, lift your chest halfway, back flat, hands on your shins.",
  ],
  [
    "star",
    "Star",
    "Step your feet wide and reach your arms out to the sides, like a star.",
  ],
  [
    "humbleWarrior",
    "Humble warrior",
    "From Warrior I, clasp your hands behind you and bow your chest inside the front knee.",
  ],
  [
    "revolvedChair",
    "Revolved chair",
    "Sit low in Chair, palms together, and twist to hook one elbow outside the opposite knee.",
  ],
  [
    "revolvedTriangle",
    "Revolved triangle",
    "Feet apart, hips facing forward. Bring the opposite hand to the front foot and reach the other arm up.",
  ],
  [
    "revolvedHighLunge",
    "Revolved high lunge",
    "In a high lunge, palms together, twist toward the front leg, elbow outside the knee.",
  ],
  [
    "revolvedSideAngle",
    "Revolved side angle",
    "In a deep lunge, twist and bring the opposite hand down outside the front foot. Other arm up.",
  ],
  [
    "standingSplit",
    "Standing split",
    "Fold forward on one leg, hands on the floor or shins, and lift the other leg high behind you.",
  ],
  [
    "handToBigToe",
    "Hand to big toe",
    "Stand on one leg, hold the other big toe and straighten that leg in front. A strap helps.",
  ],
  [
    "revolvedHalfMoon",
    "Revolved half moon",
    "Balance on one leg, the other lifted behind. Twist, opposite hand to the floor, other arm up.",
  ],
  [
    "gate",
    "Gate",
    "Kneel, stretch one leg out to the side and lean over it, the other arm reaching overhead.",
  ],
  [
    "tiger",
    "Tiger",
    "On hands and knees, reach one arm forward and the opposite leg back, long and level.",
  ],
  [
    "thunderbolt",
    "Thunderbolt",
    "Kneel and sit back on your heels, back tall, hands on your thighs. A cushion helps the knees.",
  ],
  [
    "halfCamel",
    "Half camel",
    "Kneel, reach one hand back to the heel and the other arm up. Lift the chest.",
  ],
  [
    "revolvedLowLunge",
    "Revolved low lunge",
    "Back knee down, twist toward the front leg, hand on the knee or the floor, other arm up.",
  ],
  [
    "rabbit",
    "Rabbit",
    "From Child's pose, hold your heels and roll forward onto the top of your head, hips up.",
  ],
  [
    "threeLeggedDog",
    "Three-legged dog",
    "From Downward dog, lift one leg high behind you, hips level.",
  ],
  // Part A2.
  [
    "halfSidePlank",
    "Half side plank",
    "On one hand and the knee below it, the other leg long to the side. Lift your hips, top arm up.",
  ],
  [
    "eightPoints",
    "Eight points",
    "From plank, lower knees, chest and chin to the floor. Hips stay up, elbows close to your ribs.",
  ],
  [
    "forearmPlank",
    "Forearm plank",
    "On your forearms and toes, body in one line from head to heels. Elbows under your shoulders.",
  ],
  [
    "forearmSidePlank",
    "Forearm side plank",
    "On one forearm, elbow under the shoulder, feet stacked. Lift your hips into one long line.",
  ],
  [
    "upwardPlank",
    "Upward plank",
    "Sit with legs long, hands behind you. Press up and lift your hips until your body is one straight line.",
  ],
  [
    "halfBoat",
    "Half boat",
    "Sit, lean back a little and lift your feet, knees bent, shins level. Arms reach forward.",
  ],
  [
    "sideCrow",
    "Side crow",
    "Squat and twist, hands on the floor beside you, knees on one upper arm. Tip forward, feet up.",
  ],
  [
    "wildThing",
    "Wild thing",
    "From a side plank, step the top foot behind you and lift your hips high, top arm over your head.",
  ],
  [
    "babyCobra",
    "Baby cobra",
    "Lie on your belly, hands by your chest. Lift your chest a little with your back, hands light.",
  ],
  [
    "crocodile",
    "Crocodile",
    "Lie on your belly, forehead on your stacked hands, legs relaxed. Breathe into your belly.",
  ],
  [
    "supportedBridge",
    "Supported bridge",
    "On your back, knees bent. Lift your hips and rest them on a block or cushion, arms by your sides.",
  ],
  [
    "supportedFish",
    "Supported fish",
    "Lie back over a rolled blanket under your shoulder blades, head down. Arms open, palms up.",
  ],
  [
    "wheel",
    "Wheel",
    "On your back, hands by your ears, feet flat. Press up into an arch, arms and legs straight.",
  ],
  // Part A3.
  [
    "seatedSideBend",
    "Seated side bend",
    "Sit cross-legged, one hand on the floor beside you. Reach the other arm up and over.",
  ],
  [
    "seatedCatCow",
    "Seated cat-cow",
    "Sit cross-legged, hands on your knees. Breathing in, lift your chest; breathing out, round your back.",
  ],
  [
    "lion",
    "Lion",
    "Sit on your heels, hands on your knees. Breathe out hard through an open mouth, tongue out.",
  ],
  [
    "seatedWideAngle",
    "Seated wide-angle fold",
    "Sit with your legs wide apart, toes up. Walk your hands forward and fold, back long.",
  ],
  [
    "revolvedHeadToKnee",
    "Revolved head to knee",
    "Sit with one leg out to the side, the other foot in. Lean over the long leg, top arm overhead.",
  ],
  [
    "fireLog",
    "Fire log",
    "Sit with your shins stacked, one ankle on the other knee. Sit tall or fold forward a little.",
  ],
  [
    "halfLotus",
    "Half lotus",
    "Sit cross-legged and lift one foot onto the opposite thigh. Sit tall, hands on your knees.",
  ],
  [
    "garlandTwist",
    "Garland twist",
    "In a deep squat, palms together, twist and hook one elbow outside the opposite knee.",
  ],
  [
    "reclinedHero",
    "Reclined hero",
    "Sit between your heels, then lean back onto your hands, elbows or the floor. Knees stay down.",
  ],
  [
    "supportedShoulderstand",
    "Supported shoulderstand",
    "Legs up, hands on your back, weight on your shoulders. Not with neck pain, high blood pressure or pregnancy.",
  ],
  [
    "plow",
    "Plow",
    "From shoulderstand, lower your feet behind your head. Not with neck pain, high blood pressure or pregnancy.",
  ],
  [
    "headstandPrep",
    "Headstand prep",
    "Head in your laced hands, hips high, walk your feet in. Not with neck pain, high blood pressure or pregnancy.",
  ],
  [
    "oceanBreath",
    "Ocean breath",
    "Sit tall. Breathe in and out through your nose, throat a little narrow, with a soft ocean sound.",
  ],
  [
    "alternateNostrilBreath",
    "Alternate nostril breath",
    "Sit tall. Close one nostril, breathe in, switch and breathe out. Then in on that side and switch.",
  ],
  [
    "beeBreath",
    "Bee breath",
    "Sit tall, eyes closed. Breathe in through your nose, then hum softly as you breathe out.",
  ],
  [
    "boxBreath",
    "Box breath",
    "Sit tall. Breathe in for four, hold for four, breathe out for four, hold for four.",
  ],
  [
    "coolingBreath",
    "Cooling breath",
    "Sit tall. Breathe in through a rolled tongue or through your teeth, and out through your nose.",
  ],
  [
    "reclinedEagleTwist",
    "Reclined eagle twist",
    "On your back, cross one thigh over the other and drop both knees to the side. Arms open.",
  ],
  [
    "bodyScan",
    "Body scan",
    "Lie on your back, eyes closed. Move your attention slowly from your toes up to your head.",
  ],
];

const keysWhere = (test: (exercise: (typeof YOGA_MORE_EXERCISES)[number]) => boolean) =>
  YOGA_MORE_EXERCISES.filter(test).map((exercise) => exercise.key);

describe("the yoga poses TASK-584 adds", () => {
  it("are the approved ones, with their names and lines word for word", () => {
    expect(
      YOGA_MORE_EXERCISES.map((exercise) => [
        exercise.key,
        exercise.name,
        exercise.howTo,
      ]),
    ).toEqual(APPROVED);
  });

  it("take no key, no name and no line of another exercise, nor of each other", () => {
    const before = ALL_EXERCISES.filter(
      (exercise) => !YOGA_MORE_EXERCISES.includes(exercise),
    );
    expect(before).toHaveLength(65 + YOGA_EXERCISES.length);
    const keys = new Set(before.map((exercise) => exercise.key));
    const names = new Set(before.map((exercise) => exercise.name));
    const lines = new Set(before.map((exercise) => exercise.howTo));
    for (const exercise of YOGA_MORE_EXERCISES) {
      expect(keys.has(exercise.key)).toBe(false);
      expect(names.has(exercise.name)).toBe(false);
      expect(lines.has(exercise.howTo)).toBe(false);
    }
    for (const pick of ["key", "name", "howTo"] as const) {
      expect(new Set(YOGA_MORE_EXERCISES.map((exercise) => exercise[pick])).size).toBe(
        YOGA_MORE_EXERCISES.length,
      );
    }
  });

  it("come last among the app's exercises, after the poses of TASK-531", () => {
    expect(ALL_EXERCISES.slice(-YOGA_MORE_EXERCISES.length)).toEqual(
      YOGA_MORE_EXERCISES,
    );
    for (const exercise of YOGA_MORE_EXERCISES) {
      expect(exerciseByKey(exercise.key)).toBe(exercise);
    }
  });

  it("have keys of letters and digits only, as a routine's name allows", () => {
    for (const exercise of YOGA_MORE_EXERCISES) {
      expect(exercise.key).toMatch(/^[a-z][A-Za-z0-9]*$/);
    }
  });

  it("are all held, with a pose and a breath; none is a movement", () => {
    for (const exercise of YOGA_MORE_EXERCISES) {
      expect(isMove(exercise)).toBe(false);
      expect(exercise.kind).toBeUndefined();
      expect(exercise.tempoMs).toBeUndefined();
      if (exercise.front === undefined) {
        expect(exercise.pose).not.toBe(STAND);
        expect(exercise.breath).toBeDefined();
        expect(exercise.frontBreath).toBeUndefined();
      } else {
        expect(exercise.pose).toBe(STAND);
        expect(exercise.breath).toBeUndefined();
        expect(exercise.frontBreath).toBeDefined();
      }
    }
  });

  it("are held one side at a time, but for the ones both sides share", () => {
    expect(keysWhere((exercise) => !exercise.sides)).toEqual([
      "halfFold",
      "star",
      "thunderbolt",
      "rabbit",
      "eightPoints",
      "forearmPlank",
      "upwardPlank",
      "halfBoat",
      "babyCobra",
      "crocodile",
      "supportedBridge",
      "supportedFish",
      "wheel",
      "seatedCatCow",
      "lion",
      "seatedWideAngle",
      "reclinedHero",
      "supportedShoulderstand",
      "plow",
      "headstandPrep",
      "oceanBreath",
      "alternateNostrilBreath",
      "beeBreath",
      "boxBreath",
      "coolingBreath",
      "bodyScan",
    ]);
  });

  it("keep the ones the list calls intense for whoever asks «Intense»", () => {
    for (const exercise of YOGA_MORE_EXERCISES) {
      expect(["gentle", "intense"]).toContain(exercise.level);
    }
    expect(keysWhere((exercise) => exercise.level === "intense")).toEqual([
      "revolvedSideAngle",
      "standingSplit",
      "handToBigToe",
      "revolvedHalfMoon",
      "sideCrow",
      "wildThing",
      "wheel",
      "supportedShoulderstand",
      "plow",
      "headstandPrep",
    ]);
  });

  it("are standing for the list's «standing», on the floor for the others", () => {
    expect(keysWhere((exercise) => exercise.position === "standing")).toEqual([
      "halfFold",
      "star",
      "humbleWarrior",
      "revolvedChair",
      "revolvedTriangle",
      "revolvedHighLunge",
      "revolvedSideAngle",
      "standingSplit",
      "handToBigToe",
      "revolvedHalfMoon",
      "garlandTwist",
    ]);
    expect(keysWhere((exercise) => exercise.position === "floor")).toEqual([
      "gate",
      "tiger",
      "thunderbolt",
      "halfCamel",
      "revolvedLowLunge",
      "rabbit",
      "threeLeggedDog",
      "halfSidePlank",
      "eightPoints",
      "forearmPlank",
      "forearmSidePlank",
      "upwardPlank",
      "halfBoat",
      "sideCrow",
      "wildThing",
      "babyCobra",
      "crocodile",
      "supportedBridge",
      "supportedFish",
      "wheel",
      "seatedSideBend",
      "seatedCatCow",
      "lion",
      "seatedWideAngle",
      "revolvedHeadToKnee",
      "fireLog",
      "halfLotus",
      "reclinedHero",
      "supportedShoulderstand",
      "plow",
      "headstandPrep",
      "oceanBreath",
      "alternateNostrilBreath",
      "beeBreath",
      "boxBreath",
      "coolingBreath",
      "reclinedEagleTwist",
      "bodyScan",
    ]);
  });

  it("are held 20 seconds where they take strength or balance, a minute to sit or rest, 30 otherwise", () => {
    for (const exercise of YOGA_MORE_EXERCISES) {
      expect([20, 30, 60]).toContain(exercise.seconds);
      if (exercise.level === "intense") {
        expect(exercise.seconds).toBe(20);
      }
    }
    expect(keysWhere((exercise) => exercise.seconds === 60)).toEqual([
      "thunderbolt",
      "crocodile",
      "supportedBridge",
      "supportedFish",
      "halfLotus",
      "oceanBreath",
      "alternateNostrilBreath",
      "beeBreath",
      "boxBreath",
      "coolingBreath",
      "bodyScan",
    ]);
  });

  it("say how in one or two short sentences", () => {
    for (const exercise of YOGA_MORE_EXERCISES) {
      expect(exercise.name.length).toBeGreaterThan(2);
      expect(exercise.howTo.length).toBeGreaterThan(20);
      expect(exercise.howTo.length).toBeLessThan(110);
      expect(exercise.howTo.endsWith(".")).toBe(true);
    }
  });
});
