/**
 * What the card shared of a workout at the gym shows (TASK-669 part A1,
 * ADR-0487): the Feed's numbers and exercises in two formats, and never
 * more than the post shows to whoever looks at it.
 */
import type { GymSession, GymSet } from "@shaperoute/shared-types";

import { type BodyProfile, NO_BODY } from "../body/bodyProfile";
import { heartKcal } from "../body/heartKcal";
import { gymExercise } from "./catalog";
import {
  GYM_CARD_WIDTH,
  GYM_SHARE_FORMATS,
  GYM_SHARE_PHOTO_ROWS,
  GYM_SHARE_PIXELS,
  GYM_SHARE_ROWS,
  gymCardHeight,
  gymShareCard,
  gymShareRows,
  gymShareTitle,
  moreLabel,
} from "./gymShareModel";
import { gymKcal } from "./gymKcal";

const YEAR = 2026;
const BODY: BodyProfile = { sex: "male", weightKg: 80, heightCm: 180, birthYear: 1990 };

function load(exercise: string, reps: number, kg: number, at: number): GymSet {
  return { exercise, kind: "load", reps, load_kg: kg, at_s: at, live: true };
}

/** Seven exercises: the bench with four sets, the plank with one. */
const SETS: GymSet[] = [
  load("bench_press", 8, 60, 0),
  load("bench_press", 8, 70, 60),
  load("bench_press", 5, 80, 120),
  load("bench_press", 6, 80, 180),
  load("incline_bench_press", 10, 50, 240),
  load("incline_bench_press", 10, 55, 300),
  { exercise: "plank", kind: "timed", duration_s: 90, at_s: 360, live: true },
  load("lat_pulldown", 12, 45, 420),
  load("back_squat", 5, 100, 480),
  load("deadlift", 5, 120, 540),
  { name: "My own move", kind: "bodyweight", reps: 12, at_s: 600, live: true },
];

function session(over: Partial<GymSession> = {}): GymSession {
  return {
    id: "key12345",
    started_at: "2026-12-22T17:00:00Z",
    duration_s: 3_480,
    rests: 0,
    rest_s: 0,
    show_exercises: true,
    sets: SETS,
    ...over,
  };
}

function card(
  from: GymSession | null,
  format: "post" | "story" = "post",
  body: BodyProfile = BODY,
) {
  return gymShareCard({
    session: from,
    durationS: 3_480,
    format,
    body,
    year: YEAR,
    units: "km",
    language: "en",
  });
}

test("a post is 1080 × 1350 and a Story 1080 × 1920, laid out a third as wide", () => {
  expect(GYM_SHARE_FORMATS).toEqual(["post", "story"]);
  expect(GYM_SHARE_PIXELS.post).toEqual({ width: 1080, height: 1350 });
  expect(GYM_SHARE_PIXELS.story).toEqual({ width: 1080, height: 1920 });
  expect(GYM_CARD_WIDTH * 3).toBe(GYM_SHARE_PIXELS.post.width);
  expect(gymCardHeight("post")).toBe(450);
  expect(gymCardHeight("story")).toBe(640);
});

test("the card has the Feed's numbers, in its order", () => {
  const shown = card(session({ heart_avg_bpm: 128, heart_shown: true }));
  expect(shown.exercises).toBe(true);
  expect(shown.numbers.map((number) => number.key)).toEqual([
    "time",
    "energy",
    "lifted",
    "heart",
  ]);
  expect(shown.numbers.map((number) => number.label)).toEqual([
    "Time",
    "Energy",
    "Lifted",
    "Avg heart rate",
  ]);
  const [time, energy, lifted, heart] = shown.numbers;
  expect(time?.value).toBe("58 min");
  // Every load by its reps: the bench 1920, the incline 1050, the
  // pulldown 540, the squat 500 and the deadlift 600.
  expect(lifted?.value).toBe("4610 kg");
  expect(heart?.value).toBe("128 bpm");
  // From the heart rate, as the Feed counts its owner's energy.
  expect(energy?.value).toBe(`${heartKcal(128, 3_480, BODY, YEAR)} kcal`);
});

test("without a heart rate, or a body that allows it, the energy is the sets'", () => {
  const fromSets = `${gymKcal(SETS, 3_480, BODY, YEAR)} kcal`;
  expect(card(session()).numbers[1]?.value).toBe(fromSets);
  const noBody = card(
    session({ heart_avg_bpm: 128, heart_shown: true }),
    "post",
    NO_BODY,
  );
  expect(noBody.numbers[1]?.value).toBe(`${gymKcal(SETS, 3_480, NO_BODY, YEAR)} kcal`);
});

test("a post has three exercises and a Story five, then «+ N more»", () => {
  const post = card(session());
  expect(post.rows).toHaveLength(GYM_SHARE_ROWS.post);
  expect(post.rows.map((row) => row.name)).toEqual([
    "Bench press",
    "Incline bench press",
    "Plank",
  ]);
  expect(post.more).toBe(4);
  expect(moreLabel(post.more)).toBe("+ 4 more");

  const story = card(session(), "story");
  expect(story.rows).toHaveLength(GYM_SHARE_ROWS.story);
  expect(story.more).toBe(2);
  expect(moreLabel(1)).toBe("+ 1 more");
  expect(moreLabel(0)).toBeNull();
});

/** The card of a Story, with a photo at its top or without. */
function story(from: GymSession, photo: boolean, language: "en" | "de" = "en") {
  return gymShareCard({
    session: from,
    durationS: 3_480,
    format: "story",
    photo,
    body: BODY,
    year: YEAR,
    units: "km",
    language,
  });
}

test("under its photo a Story has four exercises; a post and a Story without one, as before", () => {
  expect(GYM_SHARE_PHOTO_ROWS).toBe(4);
  expect(GYM_SHARE_ROWS).toEqual({ post: 3, story: 5 });
  expect(gymShareRows("story", true)).toBe(4);
  expect(gymShareRows("story", false)).toBe(5);
  // A post has no photo: whatever is said, its three.
  expect(gymShareRows("post", true)).toBe(3);
  expect(gymShareRows("post", false)).toBe(3);

  const withPhoto = story(session(), true);
  expect(withPhoto.rows.map((row) => row.name)).toEqual([
    "Bench press",
    "Incline bench press",
    "Plank",
    "Lat pulldown",
  ]);
  expect(withPhoto.more).toBe(3);
  expect(moreLabel(withPhoto.more)).toBe("+ 3 more");
  // The photo takes rows away, nothing else: the same numbers and muscles.
  const without = story(session(), false);
  expect(without.rows).toHaveLength(5);
  expect(without.rows.slice(0, 4)).toEqual(withPhoto.rows);
  expect(withPhoto.numbers).toEqual(without.numbers);
  expect(withPhoto.worked).toEqual(without.worked);
  // Said or not, a Story without a photo and a post are the cards of before.
  expect(card(session(), "story")).toEqual(without);
  expect(
    gymShareCard({
      session: session(),
      durationS: 3_480,
      format: "post",
      photo: true,
      body: BODY,
      year: YEAR,
      units: "km",
      language: "en",
    }),
  ).toEqual(card(session()));
});

test("a workout of one exercise has its one row under a photo, and nothing more", () => {
  const one = story(session({ sets: SETS.slice(0, 4) }), true);
  expect(one.rows).toEqual([
    {
      exercise: "bench_press",
      name: "Bench press",
      count: "4 sets",
      best: "80 kg × 6",
      marked: true,
    },
  ]);
  expect(one.more).toBe(0);
  expect(moreLabel(one.more)).toBeNull();
});

test("under a photo the exercises have the names of the language asked, German too", () => {
  const german = story(session(), true, "de");
  expect(german.rows).toHaveLength(GYM_SHARE_PHOTO_ROWS);
  expect(german.rows.map((row) => row.name)).toEqual(
    ["bench_press", "incline_bench_press", "plank", "lat_pulldown"].map(
      (key) => gymExercise(key)?.names.de,
    ),
  );
  expect(german.rows[0]?.name).not.toBe("Bench press");
});

test("with «Show exercises» off a photo changes nothing: the time and the heart rate alone", () => {
  const hidden = session({
    show_exercises: false,
    heart_avg_bpm: 128,
    heart_shown: true,
  });
  expect(story(hidden, true)).toEqual(story(hidden, false));
  expect(story(hidden, true)).toEqual({
    exercises: false,
    numbers: [
      { key: "time", label: "Time", value: "58 min" },
      { key: "heart", label: "Avg heart rate", value: "128 bpm" },
    ],
    worked: null,
    rows: [],
    more: 0,
  });
});

test("each exercise has its best set marked, and how many sets it had", () => {
  const [bench, incline, plank] = card(session()).rows;
  // The heaviest, then the most reps: 80 kg × 6, not the 80 kg × 5 before it.
  expect(bench).toEqual({
    exercise: "bench_press",
    name: "Bench press",
    count: "4 sets",
    best: "80 kg × 6",
    marked: true,
  });
  expect(incline).toMatchObject({ count: "2 sets", best: "55 kg × 10", marked: true });
  // One set alone is not a best one, as in the Feed.
  expect(plank).toEqual({
    exercise: "plank",
    name: "Plank",
    count: null,
    best: "1:30",
    marked: false,
  });
});

test("an exercise the runner named has its name and no figure's key", () => {
  const story = gymShareCard({
    session: session({ sets: SETS.slice(-1) }),
    durationS: 600,
    format: "story",
    body: BODY,
    year: YEAR,
    units: "km",
    language: "en",
  });
  expect(story.rows).toEqual([
    {
      exercise: undefined,
      name: "My own move",
      count: null,
      best: "×12",
      marked: false,
    },
  ]);
  // No known exercise: no muscles, and nothing lifted.
  expect(story.worked).toBeNull();
  expect(story.numbers.map((number) => number.key)).toEqual(["time", "energy"]);
});

test("the muscles are those of every exercise, the ones left out too", () => {
  const worked = card(session()).worked;
  expect(worked?.primary).toEqual(expect.arrayContaining(["chest", "quads"]));
  // The squat and the deadlift are under «+ 4 more» on a post.
  expect(card(session()).rows.map((row) => row.exercise)).not.toContain("back_squat");
});

test("with «Show exercises» off: the time and the heart rate alone", () => {
  const hidden = card(
    session({ show_exercises: false, heart_avg_bpm: 128, heart_shown: true }),
    "story",
  );
  expect(hidden).toEqual({
    exercises: false,
    numbers: [
      { key: "time", label: "Time", value: "58 min" },
      { key: "heart", label: "Avg heart rate", value: "128 bpm" },
    ],
    worked: null,
    rows: [],
    more: 0,
  });
});

test("a heart rate its owner hides on the post is not on the card", () => {
  for (const show_exercises of [true, false]) {
    const shown = card(
      session({ show_exercises, heart_avg_bpm: 128, heart_shown: false }),
    );
    expect(shown.numbers.map((number) => number.key)).not.toContain("heart");
  }
  // Still counted in its owner's energy, as in the Feed.
  expect(
    card(session({ heart_avg_bpm: 128, heart_shown: false })).numbers[1]?.value,
  ).toBe(`${heartKcal(128, 3_480, BODY, YEAR)} kcal`);
});

test("the title is the post's own; none, and the generic «Run», give no title", () => {
  expect(gymShareTitle("Push day")).toBe("Push day");
  expect(gymShareTitle("  Push day ")).toBe("Push day");
  expect(gymShareTitle(null)).toBeNull();
  expect(gymShareTitle("  ")).toBeNull();
  // What «My activities» hands over for a workout with no title nor place.
  expect(gymShareTitle("Run")).toBeNull();
});

test("before the API says what the post shows, the time alone", () => {
  expect(card(null)).toEqual({
    exercises: false,
    numbers: [{ key: "time", label: "Time", value: "58 min" }],
    worked: null,
    rows: [],
    more: 0,
  });
});
