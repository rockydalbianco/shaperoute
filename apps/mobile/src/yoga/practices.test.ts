import { exerciseByKey } from "../stretch/allExercises";
import { CATEGORIES } from "../stretch/categories";
import { offers, slack } from "../stretch/compose";
import { YOGA_EXERCISES } from "./exercisesYoga";
import { YOGA_MORE_EXERCISES } from "./exercisesYogaMore";
import {
  asCategory,
  choiceOf,
  composePractice,
  faceOfPractice,
  firstMinutes,
  goalsOf,
  GROUP_TINT,
  practiceByKey,
  PRACTICES,
  practicesOf,
  suggestedPractice,
  yogaPoses,
} from "./practices";

// The yoga practices (TASK-531 part B3, ADR-0426): six goals, three times
// of the day and three levels, as the sketch the user approved on
// 2026-12-02 gathers them, each one a list of poses a session is made from.

const at = (hour: number) => new Date(2026, 11, 3, hour);

describe("the yoga practices", () => {
  it("are six goals, three times of the day and three levels", () => {
    expect(practicesOf("goals").map((practice) => practice.key)).toEqual([
      "yoga_flexibility",
      "yoga_strength",
      "yoga_balancing",
      "yoga_relax",
      "yoga_energy",
      "yoga_backCare",
    ]);
    expect(practicesOf("timeOfDay").map((p) => [p.key, p.minutes])).toEqual([
      ["yoga_morning", [10]],
      ["yoga_midday", [5]],
      ["yoga_evening", [8]],
    ]);
    expect(practicesOf("level").map((p) => [p.key, p.level, p.minutes])).toEqual([
      ["yoga_gentle", "gentle", [5, 10, 20]],
      ["yoga_moderate", "moderate", [5, 10, 20]],
      ["yoga_intense", "intense", [5, 10, 20]],
    ]);
    expect(PRACTICES).toHaveLength(12);
  });

  it("have keys the server takes, none a stretching category's", () => {
    const keys = PRACTICES.map((practice) => practice.key);
    expect(new Set(keys).size).toBe(keys.length);
    const stretching = new Set(CATEGORIES.map((category) => category.key));
    for (const key of keys) {
      // ROUTINE_PATTERN in stretch_sessions.py.
      expect(key).toMatch(/^yoga_[A-Za-z0-9]{1,35}$/);
      expect(stretching.has(key)).toBe(false);
      expect(practiceByKey(key)?.key).toBe(key);
    }
    expect(practiceByKey("neck")).toBeUndefined();
  });

  it("name only poses the app knows, each once", () => {
    for (const practice of PRACTICES) {
      expect(new Set(practice.exercises).size).toBe(practice.exercises.length);
      for (const key of practice.exercises) {
        expect([practice.key, key, exerciseByKey(key) !== undefined]).toEqual([
          practice.key,
          key,
          true,
        ]);
      }
    }
  });

  it("make a session of every length they come in, within its minutes", () => {
    for (const practice of PRACTICES) {
      for (const minutes of practice.minutes) {
        expect([
          practice.key,
          minutes,
          offers(asCategory(practice), choiceOf(practice, minutes)),
        ]).toEqual([practice.key, minutes, true]);
        const routine = composePractice(practice, minutes);
        expect(routine.choice.minutes).toBe(minutes);
        expect(Math.abs(routine.seconds - minutes * 60)).toBeLessThanOrEqual(
          slack(minutes),
        );
        // The same practice and length: the same session.
        expect(composePractice(practice, minutes)).toEqual(routine);
      }
    }
  });

  it("keep the intense poses for «Intense»", () => {
    for (const practice of PRACTICES) {
      for (const minutes of practice.minutes) {
        const intense = composePractice(practice, minutes).exercises.filter(
          (exercise) => exercise.level === "intense",
        );
        if (practice.level === "intense") {
          expect(intense.length).toBeGreaterThan(0);
        } else {
          expect([practice.key, minutes, intense.map((e) => e.key)]).toEqual([
            practice.key,
            minutes,
            [],
          ]);
        }
      }
    }
  });

  it("open on ten minutes, or on their only length", () => {
    expect(firstMinutes(practiceByKey("yoga_strength")!)).toBe(10);
    expect(firstMinutes(practiceByKey("yoga_evening")!)).toBe(8);
    expect(composePractice(practiceByKey("yoga_midday")!).choice.minutes).toBe(5);
  });

  it("give every yoga pose, TASK-531's and TASK-584's, a goal it is good for", () => {
    for (const exercise of [...YOGA_EXERCISES, ...YOGA_MORE_EXERCISES]) {
      expect([exercise.key, goalsOf(exercise.key).length > 0]).toEqual([
        exercise.key,
        true,
      ]);
    }
    expect(goalsOf("crow")).toEqual(["yoga_strength", "yoga_balancing"]);
    // A time of the day and a level are not what a pose is good for.
    expect(goalsOf("eagle")).toEqual(["yoga_balancing"]);
    expect(goalsOf("nothing")).toEqual([]);
  });

  it("draw a pose of their own on the tile, no two tiles the same", () => {
    for (const practice of PRACTICES) {
      expect(practice.exercises).toContain(practice.face);
      expect(faceOfPractice(practice).key).toBe(practice.face);
    }
    const tiles = [...practicesOf("goals"), ...practicesOf("timeOfDay")].map(
      (practice) => practice.face,
    );
    expect(new Set(tiles).size).toBe(tiles.length);
  });

  it("wear the three colours of the sketch", () => {
    expect(GROUP_TINT).toEqual({
      goals: "body",
      timeOfDay: "moments",
      level: "sports",
    });
    expect(asCategory(practiceByKey("yoga_evening")!).group).toBe("moments");
  });
});

describe("the list of poses", () => {
  it("is the yoga poses, TASK-531's then TASK-584's, and the 20 stretches that are yoga poses", () => {
    const poses = yogaPoses();
    // «Forearm side plank» and «Seated cat-cow» have no Sanskrit name, so they are no poses of the list.
    const named = YOGA_MORE_EXERCISES.filter(
      (exercise) => !["forearmSidePlank", "seatedCatCow"].includes(exercise.key),
    );
    const yoga = 37 + named.length;
    expect(poses).toHaveLength(yoga + 20);
    expect(poses.slice(0, 37)).toEqual(YOGA_EXERCISES);
    expect(poses.slice(37, yoga)).toEqual(named);
    expect(poses[yoga].key).toBe("downDog");
  });
});

describe("what «Today» suggests", () => {
  it("is the practice of the time of the day", () => {
    expect(suggestedPractice(at(4)).key).toBe("yoga_morning");
    expect(suggestedPractice(at(10)).key).toBe("yoga_morning");
    expect(suggestedPractice(at(11)).key).toBe("yoga_midday");
    expect(suggestedPractice(at(16)).key).toBe("yoga_midday");
    expect(suggestedPractice(at(17)).key).toBe("yoga_evening");
    expect(suggestedPractice(at(23)).key).toBe("yoga_evening");
    expect(suggestedPractice(at(3)).key).toBe("yoga_evening");
  });
});
