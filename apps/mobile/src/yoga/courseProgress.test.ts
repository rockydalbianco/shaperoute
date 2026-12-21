import { courseByKey, dayKey, daysOf } from "./courses";
import {
  coursesInProgress,
  finished,
  noteCourseDay,
  openDay,
  PROGRESS_FILE,
  progressFrom,
  progressOf,
  resetCourseProgressForTests,
  startAgain,
} from "./courseProgress";

// How far each yoga course has gone (TASK-531 part C, ADR-0426): one day at
// a time, no date counts, a finished course can be done again; kept on the
// phone.

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  // A write that fails after the file was emptied: the app closed by iOS
  // in between, or the phone full (TASK-566).
  const failingWrites = new Set<string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      if (failingWrites.has(this.uri)) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
  }
  return {
    File,
    files,
    failingWrites,
    Paths: { document: { uri: "file:///documents/" } },
  };
});

const { files, failingWrites } = jest.requireMock<{
  files: Map<string, string>;
  failingWrites: Set<string>;
}>("expo-file-system");
const PATH = `file:///documents/${PROGRESS_FILE}`;

const desk = courseByKey("course_desk")!;
const toes = courseByKey("course_toes")!;
const sleep = courseByKey("course_sleep")!;

function doDays(course: typeof desk, days: number, from = 1, at = 1000) {
  for (let day = from; day < from + days; day += 1) {
    noteCourseDay(dayKey(course, day), at + day);
  }
}

beforeEach(() => {
  files.clear();
  failingWrites.clear();
  resetCourseProgressForTests();
});

describe("a course's progress", () => {
  it("is nothing done for one never begun, with day 1 open", () => {
    expect(progressOf(desk)).toEqual({ done: 0, rounds: 0, at: 0 });
    expect(openDay(desk, progressOf(desk))).toBe(1);
    expect(files.has(PATH)).toBe(false);
  });

  it("moves one day when the open day is done, and is kept on the phone", () => {
    noteCourseDay("course_desk_d01", 5000);
    expect(progressOf(desk)).toEqual({ done: 1, rounds: 0, at: 5000 });
    expect(openDay(desk, progressOf(desk))).toBe(2);
    expect(JSON.parse(files.get(PATH)!)).toEqual({
      course_desk: { done: 1, rounds: 0, at: 5000 },
    });
    resetCourseProgressForTests();
    expect(progressOf(desk).done).toBe(1);
  });

  it("does not move for a day not open yet, or one done before", () => {
    noteCourseDay("course_desk_d02");
    expect(progressOf(desk).done).toBe(0);
    doDays(desk, 3);
    noteCourseDay("course_desk_d02", 99_999);
    expect(progressOf(desk)).toEqual({ done: 3, rounds: 0, at: 1003 });
  });

  it("does not move for a routine that is no course's day", () => {
    noteCourseDay("yoga_strength");
    noteCourseDay("neck");
    noteCourseDay("course_sun_d08");
    expect(files.has(PATH)).toBe(false);
  });

  it("knows no dates: a day missed resets nothing", () => {
    noteCourseDay("course_sleep_d01", 1000);
    noteCourseDay("course_sleep_d02", 1000 + 30 * 24 * 3600 * 1000);
    expect(progressOf(sleep).done).toBe(2);
  });

  it("finishes on the last day, counts the round, and starts again", () => {
    doDays(desk, 10);
    const done = progressOf(desk);
    expect(done).toEqual({ done: 10, rounds: 1, at: 1010 });
    expect(finished(desk, done)).toBe(true);
    expect(openDay(desk, done)).toBeNull();
    noteCourseDay("course_desk_d10", 2000);
    expect(progressOf(desk).rounds).toBe(1);

    startAgain(desk, 3000);
    expect(progressOf(desk)).toEqual({ done: 0, rounds: 1, at: 3000 });
    expect(openDay(desk, progressOf(desk))).toBe(1);
    doDays(desk, 10, 1, 4000);
    expect(progressOf(desk).rounds).toBe(2);
  });

  it("starts again only a finished course", () => {
    doDays(desk, 4);
    startAgain(desk, 9000);
    expect(progressOf(desk)).toEqual({ done: 4, rounds: 0, at: 1004 });
  });
});

describe("the courses in progress", () => {
  it("are those begun and not finished, the one moved last first", () => {
    expect(coursesInProgress()).toEqual([]);
    doDays(toes, 2, 1, 1000);
    doDays(sleep, 1, 1, 5000);
    doDays(desk, 10, 1, 2000);
    expect(coursesInProgress().map((course) => course.key)).toEqual([
      "course_sleep",
      "course_toes",
    ]);
    noteCourseDay("course_toes_d03", 9000);
    expect(coursesInProgress()[0].key).toBe("course_toes");
  });
});

describe("a kept file", () => {
  it("keeps what it can read and leaves the rest out", () => {
    expect(progressFrom(null)).toEqual({});
    expect(progressFrom([1])).toEqual({});
    expect(
      progressFrom({
        course_desk: { done: 3, rounds: 1, at: 7 },
        course_toes: { done: 31, rounds: 0, at: 7 },
        course_gone: { done: 1, rounds: 0, at: 7 },
        course_back: { done: "2", rounds: 0, at: 7 },
        course_hips: { done: 1.5, rounds: 0, at: 7 },
      }),
    ).toEqual({
      course_desk: { done: 3, rounds: 1, at: 7 },
      // More days than the course has now: finished (TASK-566).
      course_toes: { done: daysOf(toes), rounds: 0, at: 7 },
    });
  });

  it("broken is nothing done", () => {
    files.set(PATH, "{not json");
    expect(progressOf(desk).done).toBe(0);
  });
});

// TASK-566: written through a copy beside the file; nothing read is lost
// at the next save.
describe("a save", () => {
  it("cut short after the file was emptied loses no day done", () => {
    doDays(desk, 2);
    failingWrites.add(PATH);
    noteCourseDay(dayKey(desk, 3), 9000);
    expect(files.get(PATH)).toBe("");
    // The next opening reads the copy.
    resetCourseProgressForTests();
    expect(progressOf(desk)).toEqual({ done: 3, rounds: 0, at: 9000 });
  });

  it("whose copy could not be written leaves the progress of before", () => {
    doDays(desk, 2);
    failingWrites.add(`${PATH}.copy`);
    noteCourseDay(dayKey(desk, 3), 9000);
    resetCourseProgressForTests();
    expect(progressOf(desk).done).toBe(2);
  });

  it("writes back the courses the app no longer has, as they were", () => {
    const gone = { done: 4, rounds: 2, at: 77, extra: "kept" };
    files.set(
      PATH,
      JSON.stringify({ course_gone: gone, course_desk: { done: 1, rounds: 0, at: 5 } }),
    );
    expect(coursesInProgress().map((course) => course.key)).toEqual(["course_desk"]);
    noteCourseDay(dayKey(desk, 2), 6000);
    expect(JSON.parse(files.get(PATH)!)).toEqual({
      course_gone: gone,
      course_desk: { done: 2, rounds: 0, at: 6000 },
    });
  });

  it("of a course made shorter by an update keeps it finished, ready to start again", () => {
    files.set(PATH, JSON.stringify({ course_toes: { done: 99, rounds: 1, at: 5 } }));
    const was = progressOf(toes);
    expect(finished(toes, was)).toBe(true);
    expect(openDay(toes, was)).toBeNull();
    startAgain(toes, 8000);
    expect(progressOf(toes)).toEqual({ done: 0, rounds: 1, at: 8000 });
  });

  it("reads a file kept before the copy existed as it is", () => {
    files.set(PATH, JSON.stringify({ course_sleep: { done: 2, rounds: 0, at: 5 } }));
    expect(progressOf(sleep)).toEqual({ done: 2, rounds: 0, at: 5 });
    expect(files.has(`${PATH}.copy`)).toBe(false);
  });
});
