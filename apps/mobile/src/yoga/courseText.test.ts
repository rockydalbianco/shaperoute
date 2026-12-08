import { courseByKey, COURSES } from "./courses";
import {
  courseAbout,
  courseFacts,
  courseLine,
  courseName,
  dayTitle,
  STAGE_TITLES,
} from "./courseText";

// The words of the yoga courses (TASK-531 part C, ADR-0426), in English as
// the user approved them on 2026-12-02 and 2026-12-04, and the eight of
// TASK-584 part B on 2026-12-08.

describe("the words of the courses", () => {
  it("name the seventeen courses as approved, the splits as «Front splits»", () => {
    expect(COURSES.map(courseName)).toEqual([
      "Yoga for beginners",
      "Sun salutation",
      "Touch your toes",
      "Front splits",
      "Open hips",
      "Healthy back",
      "Desk posture",
      "Mobility for runners",
      "Better sleep",
      "Core strength",
      "Better balance",
      "Open heart",
      "Breathe",
      "Twists",
      "Arms and upside down",
      "Yoga for cyclists",
      "30-day journey",
    ]);
  });

  it("say what each course is, word for word", () => {
    expect(COURSES.map(courseAbout)).toEqual([
      "The basic poses, one small step a day. No experience needed.",
      "The classic sequence, learned one piece at a time.",
      "Five minutes a day for the back of the legs and the hips.",
      "The back of the legs first, then the front of the hips. Go only as far as feels good.",
      "Three weeks of hip openers, from seated poses to Pigeon.",
      "Gentle moves and a little strength for the whole back.",
      "Five minutes for neck, shoulders and chest after hours at a desk.",
      "Hips, legs and calves, on days with a run and days without.",
      "Slow poses, mostly lying down, for the evening before bed.",
      "From planks on your knees to Boat and Side plank, two weeks for a stronger middle.",
      "From Tree to Standing split, Hand to big toe and Half moon, ten days on one leg.",
      "From Baby cobra to Camel and Wheel, one step at a time.",
      "Five minutes sitting tall, a new way of breathing each day.",
      "Standing, seated and lying twists for a spine that turns with ease.",
      "Arms first, then Crow and the first upside-down poses. Not with neck pain, high blood pressure or pregnancy.",
      "Hips, thighs, back and neck after the bike, a week of gentle poses.",
      "A month through the whole catalogue: every week a new theme, from 10 to 20 minutes.",
    ]);
  });

  it("have a title in the tables for every stage, and no other", () => {
    const used = COURSES.flatMap((course) => course.stages.map((stage) => stage.title));
    expect(new Set(used)).toEqual(new Set(STAGE_TITLES));
    expect(used).toHaveLength(STAGE_TITLES.length);
  });

  it("write the lines of a course and of a day", () => {
    const beginners = courseByKey("course_beginners")!;
    expect(courseLine(courseByKey("course_toes")!)).toBe("30 days · 5 min");
    expect(courseLine(courseByKey("course_sun")!)).toBe("7 days · 5–10 min");
    expect(courseFacts(beginners)).toBe("14 days · 10 min a day · Gentle");
    expect(dayTitle(beginners, 4)).toBe("Day 4 · Standing strong");
    expect(dayTitle(beginners, 1)).toBe("Day 1 · Breath and ground");
    const sun = courseByKey("course_sun")!;
    expect(dayTitle(sun, 1)).toBe("Day 1 · Piece by piece");
    expect(dayTitle(sun, 3)).toBe("Day 3 · Slow salutation");
    expect(dayTitle(sun, 7)).toBe("Day 7 · The whole salutation");
  });
});
