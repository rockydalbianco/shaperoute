import { TABLES } from "../i18n/translate";
import { ALL_EXERCISES, exerciseByKey } from "../stretch/allExercises";
import { YOGA_EXERCISES } from "./exercisesYoga";
import { YOGA_MORE_EXERCISES } from "./exercisesYogaMore";
import { SANSKRIT_KEYS, sanskritName } from "./sanskrit";

/** The stretching exercises that are yoga poses, by the name the app shows. */
const OF_TODAY: readonly (readonly [key: string, name: string, sanskrit: string])[] = [
  ["downDog", "Downward dog", "Adho Mukha Svanasana"],
  ["child", "Child's pose", "Balasana"],
  ["catCow", "Cat–cow", "Marjaryasana–Bitilasana"],
  ["sphinx", "Sphinx", "Salamba Bhujangasana"],
  ["pigeon", "Pigeon", "Eka Pada Rajakapotasana"],
  ["bridge", "Bridge", "Setu Bandha Sarvangasana"],
  ["butterfly", "Butterfly", "Baddha Konasana"],
  ["lizard", "Lizard lunge", "Utthan Pristhasana"],
  ["deepSquat", "Deep squat", "Malasana"],
  ["forwardFold", "Forward fold", "Uttanasana"],
  ["seatedFold", "Seated forward fold", "Paschimottanasana"],
  ["wideFold", "Wide-leg forward fold", "Prasarita Padottanasana"],
  ["seatedTwist", "Seated twist", "Ardha Matsyendrasana"],
  ["lyingTwist", "Lying twist", "Supta Matsyendrasana"],
  ["halfSplit", "Half split", "Ardha Hanumanasana"],
  ["frog", "Frog", "Mandukasana"],
  ["legsUpWall", "Legs up the wall", "Viparita Karani"],
  // TASK-584: «Raised arms» and «Standing figure four» are these two.
  ["overheadReach", "Overhead reach", "Urdhva Hastasana"],
  ["glute", "Glute stretch", "Eka Pada Utkatasana"],
  ["restBreath", "Resting breath", "Savasana"],
];

/** The yoga poses' Sanskrit names, in the order of the approved list. */
const OF_YOGA: readonly string[] = [
  "Tadasana",
  "Utkatasana",
  "Virabhadrasana I",
  "Virabhadrasana II",
  "Virabhadrasana III",
  "Viparita Virabhadrasana",
  "Trikonasana",
  "Utthita Parsvakonasana",
  "Parsvottanasana",
  "Anjaneyasana",
  "Ashta Chandrasana",
  "Utkata Konasana",
  "Vrksasana",
  "Garudasana",
  "Ardha Chandrasana",
  "Natarajasana",
  "Phalakasana",
  "Chaturanga Dandasana",
  "Vasisthasana",
  "Bhujangasana",
  "Urdhva Mukha Svanasana",
  "Salabhasana",
  "Dhanurasana",
  "Ustrasana",
  "Ardha Pincha Mayurasana",
  "Uttana Shishosana",
  "Sukhasana",
  "Dandasana",
  "Navasana",
  "Janu Sirsasana",
  "Gomukhasana",
  "Virasana",
  "Ardha Purvottanasana",
  "Ananda Balasana",
  "Supta Baddha Konasana",
  "Matsyasana",
  "Bakasana",
];

/**
 * The Sanskrit names of the poses TASK-584 adds, as the user approved them
 * on 2026-12-07, in the order of `YOGA_MORE_EXERCISES`.
 */
const OF_YOGA_MORE: readonly string[] = [
  "Ardha Uttanasana",
  "Utthita Tadasana",
  "Baddha Virabhadrasana",
  "Parivrtta Utkatasana",
  "Parivrtta Trikonasana",
  "Parivrtta Alanasana",
  "Parivrtta Parsvakonasana",
  "Urdhva Prasarita Eka Padasana",
  "Utthita Hasta Padangusthasana",
  "Parivrtta Ardha Chandrasana",
  "Parighasana",
  "Vyaghrasana",
  "Vajrasana",
  "Ardha Ustrasana",
  "Parivrtta Anjaneyasana",
  "Sasangasana",
  "Eka Pada Adho Mukha Svanasana",
  // Part A2, forecast: the agent's names, for the user to confirm.
  "Ardha Vasisthasana",
  "Ashtanga Namaskara",
  "Makara Adho Mukha Svanasana",
  "Purvottanasana",
  "Ardha Navasana",
  "Parsva Bakasana",
  "Camatkarasana",
  "Ardha Bhujangasana",
  "Makarasana",
  "Salamba Setu Bandhasana",
  "Salamba Matsyasana",
  "Urdhva Dhanurasana",
  // Part A3.
  "Parsva Sukhasana",
  "Simhasana",
  "Upavistha Konasana",
  "Parivrtta Janu Sirsasana",
  "Agnistambhasana",
  "Ardha Padmasana",
  "Parivrtta Malasana",
  "Supta Virasana",
  "Salamba Sarvangasana",
  "Halasana",
  "Salamba Sirsasana",
  "Ujjayi",
  "Nadi Shodhana",
  "Bhramari",
  "Sama Vritti",
  "Sitali",
  "Supta Garudasana",
  "Yoga Nidra",
];

/** «Forearm side plank» and «Seated cat-cow» have no Sanskrit name of their own, so they are no poses of the list. */
const UNNAMED = ["forearmSidePlank", "seatedCatCow"];
const NAMED_MORE = YOGA_MORE_EXERCISES.filter(
  (exercise) => !UNNAMED.includes(exercise.key),
);

/** Every exercise with a Sanskrit name: the yoga poses and the 20 stretches. */
const NAMED = 37 + OF_YOGA_MORE.length + 20;

describe("the Sanskrit names of the poses", () => {
  it("names every yoga pose, as approved", () => {
    expect(YOGA_EXERCISES.map((exercise) => sanskritName(exercise.key))).toEqual(
      OF_YOGA,
    );
    expect(NAMED_MORE.map((exercise) => sanskritName(exercise.key))).toEqual(
      OF_YOGA_MORE,
    );
    for (const key of UNNAMED) {
      expect(sanskritName(key)).toBeUndefined();
    }
  });

  it("names the twenty stretching exercises that are yoga poses, by their keys", () => {
    expect(OF_TODAY).toHaveLength(20);
    for (const [key, name, sanskrit] of OF_TODAY) {
      // The key is the exercise the list means: it has that name today.
      expect(exerciseByKey(key)?.name).toBe(name);
      expect(sanskritName(key)).toBe(sanskrit);
    }
  });

  it("names those and no other: an exercise without a Sanskrit name has none", () => {
    expect(SANSKRIT_KEYS).toHaveLength(NAMED);
    expect([...SANSKRIT_KEYS].sort()).toEqual(
      [
        ...YOGA_EXERCISES.map((exercise) => exercise.key),
        ...NAMED_MORE.map((exercise) => exercise.key),
        ...OF_TODAY.map(([key]) => key),
      ].sort(),
    );
    const named = new Set(SANSKRIT_KEYS);
    const plain = ALL_EXERCISES.filter((exercise) => !named.has(exercise.key));
    // Since part B3 the 37 yoga poses are among the app's exercises.
    expect(plain).toHaveLength(ALL_EXERCISES.length - NAMED);
    for (const exercise of plain) {
      expect(sanskritName(exercise.key)).toBeUndefined();
    }
    expect(sanskritName("quad")).toBeUndefined();
    expect(sanskritName("fromANewerVersion")).toBeUndefined();
    // Not a name inherited from every object.
    expect(sanskritName("toString")).toBeUndefined();
    expect(sanskritName("constructor")).toBeUndefined();
  });

  it("gives each pose a name of its own, written without diacritics", () => {
    const names = SANSKRIT_KEYS.map((key) => sanskritName(key) as string);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      // Plain letters, a space between words, a dash for the cat and the cow.
      expect(name).toMatch(/^[A-Z][A-Za-z]+(?:[ –][A-Z][A-Za-z]*)*$/);
    }
  });

  it("is never translated: no language has a Sanskrit name among its texts", () => {
    for (const table of Object.values(TABLES)) {
      for (const key of SANSKRIT_KEYS) {
        expect((sanskritName(key) as string) in table).toBe(false);
      }
    }
  });
});
