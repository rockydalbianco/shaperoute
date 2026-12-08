/**
 * The Sanskrit name of a pose, by the key of its exercise (TASK-531 part A,
 * ADR-0426): the 37 yoga poses of `exercisesYoga.ts`, the ones of
 * `exercisesYogaMore.ts` (TASK-584) and the 20 stretching exercises that
 * are yoga poses too. Written without diacritics, in the most used form,
 * as the user approved them on 2026-12-02 and 2026-12-07.
 *
 * A Sanskrit name is the same in every language: it never goes through `t`
 * or `tLater`, and it is shown small, under the translated name, only
 * where there is one.
 */
const SANSKRIT: Readonly<Record<string, string>> = {
  // The yoga poses, in the order of `YOGA_EXERCISES`.
  mountain: "Tadasana",
  chairPose: "Utkatasana",
  warrior1: "Virabhadrasana I",
  warrior2: "Virabhadrasana II",
  warrior3: "Virabhadrasana III",
  reverseWarrior: "Viparita Virabhadrasana",
  triangle: "Trikonasana",
  sideAngle: "Utthita Parsvakonasana",
  pyramid: "Parsvottanasana",
  lowLunge: "Anjaneyasana",
  highLunge: "Ashta Chandrasana",
  goddess: "Utkata Konasana",
  tree: "Vrksasana",
  eagle: "Garudasana",
  halfMoon: "Ardha Chandrasana",
  dancer: "Natarajasana",
  plank: "Phalakasana",
  lowPlank: "Chaturanga Dandasana",
  sidePlank: "Vasisthasana",
  cobra: "Bhujangasana",
  upDog: "Urdhva Mukha Svanasana",
  locust: "Salabhasana",
  bow: "Dhanurasana",
  camel: "Ustrasana",
  dolphin: "Ardha Pincha Mayurasana",
  puppy: "Uttana Shishosana",
  easySeat: "Sukhasana",
  staff: "Dandasana",
  boat: "Navasana",
  headToKnee: "Janu Sirsasana",
  cowFace: "Gomukhasana",
  hero: "Virasana",
  reverseTable: "Ardha Purvottanasana",
  happyBaby: "Ananda Balasana",
  reclinedButterfly: "Supta Baddha Konasana",
  fish: "Matsyasana",
  crow: "Bakasana",
  // The yoga poses TASK-584 adds, in the order of `YOGA_MORE_EXERCISES`.
  halfFold: "Ardha Uttanasana",
  star: "Utthita Tadasana",
  humbleWarrior: "Baddha Virabhadrasana",
  revolvedChair: "Parivrtta Utkatasana",
  revolvedTriangle: "Parivrtta Trikonasana",
  revolvedHighLunge: "Parivrtta Alanasana",
  revolvedSideAngle: "Parivrtta Parsvakonasana",
  standingSplit: "Urdhva Prasarita Eka Padasana",
  handToBigToe: "Utthita Hasta Padangusthasana",
  revolvedHalfMoon: "Parivrtta Ardha Chandrasana",
  gate: "Parighasana",
  tiger: "Vyaghrasana",
  thunderbolt: "Vajrasana",
  halfCamel: "Ardha Ustrasana",
  revolvedLowLunge: "Parivrtta Anjaneyasana",
  rabbit: "Sasangasana",
  threeLeggedDog: "Eka Pada Adho Mukha Svanasana",
  // Part A2. «Forearm side plank» has no Sanskrit name of its own.
  halfSidePlank: "Ardha Vasisthasana",
  eightPoints: "Ashtanga Namaskara",
  forearmPlank: "Makara Adho Mukha Svanasana",
  upwardPlank: "Purvottanasana",
  halfBoat: "Ardha Navasana",
  sideCrow: "Parsva Bakasana",
  wildThing: "Camatkarasana",
  babyCobra: "Ardha Bhujangasana",
  crocodile: "Makarasana",
  supportedBridge: "Salamba Setu Bandhasana",
  supportedFish: "Salamba Matsyasana",
  wheel: "Urdhva Dhanurasana",
  // Part A3. «Seated cat-cow» has no Sanskrit name of its own.
  seatedSideBend: "Parsva Sukhasana",
  lion: "Simhasana",
  seatedWideAngle: "Upavistha Konasana",
  revolvedHeadToKnee: "Parivrtta Janu Sirsasana",
  fireLog: "Agnistambhasana",
  halfLotus: "Ardha Padmasana",
  garlandTwist: "Parivrtta Malasana",
  reclinedHero: "Supta Virasana",
  supportedShoulderstand: "Salamba Sarvangasana",
  plow: "Halasana",
  headstandPrep: "Salamba Sirsasana",
  oceanBreath: "Ujjayi",
  alternateNostrilBreath: "Nadi Shodhana",
  beeBreath: "Bhramari",
  boxBreath: "Sama Vritti",
  coolingBreath: "Sitali",
  reclinedEagleTwist: "Supta Garudasana",
  bodyScan: "Yoga Nidra",
  // The stretching exercises that are yoga poses, by their stretching keys.
  downDog: "Adho Mukha Svanasana",
  child: "Balasana",
  catCow: "Marjaryasana–Bitilasana",
  sphinx: "Salamba Bhujangasana",
  pigeon: "Eka Pada Rajakapotasana",
  bridge: "Setu Bandha Sarvangasana",
  butterfly: "Baddha Konasana",
  lizard: "Utthan Pristhasana",
  deepSquat: "Malasana",
  forwardFold: "Uttanasana",
  seatedFold: "Paschimottanasana",
  wideFold: "Prasarita Padottanasana",
  seatedTwist: "Ardha Matsyendrasana",
  lyingTwist: "Supta Matsyendrasana",
  halfSplit: "Ardha Hanumanasana",
  frog: "Mandukasana",
  legsUpWall: "Viparita Karani",
  // Two more, which TASK-584's list had as poses of their own (2026-12-07).
  overheadReach: "Urdhva Hastasana",
  glute: "Eka Pada Utkatasana",
  // «Resting breath» is the pose yoga calls the corpse.
  restBreath: "Savasana",
};

/** Every key that has a Sanskrit name. */
export const SANSKRIT_KEYS: readonly string[] = Object.keys(SANSKRIT);

const BY_KEY: ReadonlyMap<string, string> = new Map(Object.entries(SANSKRIT));

/** The Sanskrit name of the exercise with this key; none, when it has none. */
export function sanskritName(key: string): string | undefined {
  return BY_KEY.get(key);
}
