import { exerciseByKey } from "../stretch/allExercises";
import {
  composeDay,
  COURSE_DAYS,
  courseByKey,
  COURSES,
  dayKey,
  dayOfRoutine,
  daysOf,
  stageOf,
  stretchingCourses,
} from "./courses";
import { PRACTICES } from "./practices";

// The nine yoga courses (TASK-531 part C, ADR-0426): as many days as the
// user approved, a session for each, the same one every time.

const ROUTINE_PATTERN = /^[A-Za-z0-9_]{1,40}$/;

const open = COURSES.filter((course) => !course.soon);

function everyDay(): [string, number][] {
  return open.flatMap((course) =>
    Array.from({ length: daysOf(course) }, (_, i): [string, number] => [
      course.key,
      i + 1,
    ]),
  );
}

describe("the yoga courses", () => {
  it("are the nine approved, with their days and minutes", () => {
    expect(
      COURSES.map((course) => [course.key, daysOf(course), course.minutes]),
    ).toEqual([
      ["course_beginners", 14, [10]],
      ["course_sun", 7, [5, 10]],
      ["course_toes", 30, [5]],
      ["course_splits", 30, [10]],
      ["course_hips", 21, [8]],
      ["course_back", 14, [8]],
      ["course_desk", 10, [5]],
      ["course_runners", 14, [8]],
      ["course_sleep", 7, [10]],
    ]);
    for (const course of COURSES) {
      expect(daysOf(course)).toBe(COURSE_DAYS[course.key]);
    }
  });

  it("keep «Sun salutation» for the flows, with no days yet", () => {
    expect(COURSES.filter((course) => course.soon).map((course) => course.key)).toEqual(
      ["course_sun"],
    );
    expect(courseByKey("course_sun")?.stages).toEqual([]);
  });

  it("show four on the stretching home too", () => {
    expect(stretchingCourses().map((course) => course.key)).toEqual([
      "course_toes",
      "course_splits",
      "course_desk",
      "course_runners",
    ]);
  });

  it("name only poses the app has, and draw one of them on the tile", () => {
    for (const course of COURSES) {
      expect(exerciseByKey(course.face)).toBeDefined();
      for (const stage of course.stages) {
        expect(new Set(stage.exercises).size).toBe(stage.exercises.length);
        for (const key of stage.exercises) {
          expect([course.key, key, exerciseByKey(key) !== undefined]).toEqual([
            course.key,
            key,
            true,
          ]);
        }
      }
    }
  });

  it("have keys of their own, never a practice's", () => {
    const keys = COURSES.map((course) => course.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) {
      expect(key.startsWith("course_")).toBe(true);
      expect(PRACTICES.some((practice) => practice.key === key)).toBe(false);
    }
  });
});

describe("a day of a course", () => {
  it("is saved under a routine the server takes", () => {
    for (const [key, day] of everyDay()) {
      const routine = dayKey(courseByKey(key)!, day);
      expect(routine).toMatch(ROUTINE_PATTERN);
      expect(dayOfRoutine(routine)).toEqual({ course: courseByKey(key), day });
    }
    expect(dayKey(courseByKey("course_toes")!, 7)).toBe("course_toes_d07");
  });

  it("is no day when the routine is something else", () => {
    expect(dayOfRoutine("yoga_strength")).toBeNull();
    expect(dayOfRoutine("neck")).toBeNull();
    expect(dayOfRoutine("course_toes_d31")).toBeNull();
    expect(dayOfRoutine("course_toes_d00")).toBeNull();
    expect(dayOfRoutine("course_sun_d01")).toBeNull();
    expect(dayOfRoutine("course_nope_d01")).toBeNull();
  });

  it("fills the course's minutes at its stage's level, every day", () => {
    for (const [key, day] of everyDay()) {
      const course = courseByKey(key)!;
      const session = composeDay(course, day);
      const intense = stageOf(course, day).stage.intense;
      expect([key, day, session.choice]).toEqual([
        key,
        day,
        {
          minutes: course.minutes[0],
          level: intense ? "intense" : "gentle",
          where: "any",
        },
      ]);
      expect(session.exercises.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("is always the same session, and not the day before's", () => {
    for (const [key, day] of everyDay()) {
      const course = courseByKey(key)!;
      expect(composeDay(course, day)).toEqual(composeDay(course, day));
      if (day > 1 && stageOf(course, day).index > 0) {
        expect([key, day, composeDay(course, day).exercises]).not.toEqual([
          key,
          day,
          composeDay(course, day - 1).exercises,
        ]);
      }
    }
  });

  it("is in the stage its days say", () => {
    const beginners = courseByKey("course_beginners")!;
    expect(stageOf(beginners, 1)).toEqual({ stage: beginners.stages[0], index: 0 });
    expect(stageOf(beginners, 4)).toEqual({ stage: beginners.stages[1], index: 0 });
    expect(stageOf(beginners, 14)).toEqual({ stage: beginners.stages[3], index: 2 });
    expect(() => stageOf(beginners, 15)).toThrow();
  });
});
