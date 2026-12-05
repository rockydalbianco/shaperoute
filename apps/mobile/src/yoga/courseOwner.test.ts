import { setCurrentOwner } from "../account/currentOwner";
import { forgetPhoneDataOf } from "../account/phoneOwners";
import {
  coursesInProgress,
  noteCourseDay,
  PROGRESS_FILE,
  progressOf,
  resetCourseProgressForTests,
} from "./courseProgress";
import { courseByKey, dayKey } from "./courses";

// The progress of the yoga courses belongs to the account signed in
// (TASK-566, the user's choice «Sì, per account», as the body since
// TASK-507 D): another account on the same phone starts its courses at day
// one, and the first one finds its own again.

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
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
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const doc = (name: string) => `file:///documents/${name}`;

const desk = courseByKey("course_desk")!;
const sleep = courseByKey("course_sleep")!;

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  resetCourseProgressForTests();
});

test("another account starts at day one; the first finds its days again", () => {
  setCurrentOwner(11);
  noteCourseDay(dayKey(desk, 1), 1000);
  noteCourseDay(dayKey(desk, 2), 2000);
  setCurrentOwner(22);
  expect(progressOf(desk).done).toBe(0);
  expect(coursesInProgress()).toEqual([]);
  noteCourseDay(dayKey(sleep, 1), 3000);
  setCurrentOwner(11);
  expect(progressOf(desk)).toEqual({ done: 2, rounds: 0, at: 2000 });
  expect(progressOf(sleep).done).toBe(0);
});

test("the file of a phone from before goes, with its copy, to the first account that reads it", () => {
  const before = JSON.stringify({
    course_desk: { done: 3, rounds: 0, at: 5 },
    course_gone: { done: 1, rounds: 0, at: 5 },
  });
  files.set(doc(PROGRESS_FILE), before);
  files.set(doc(`${PROGRESS_FILE}.copy`), before);
  setCurrentOwner(11);
  // Read only, nothing saved.
  expect(progressOf(desk).done).toBe(3);
  setCurrentOwner(22);
  expect(progressOf(desk).done).toBe(0);
  // A day done by the second account does not bring back the first one's
  // courses, known or not.
  noteCourseDay(dayKey(desk, 1), 6000);
  expect(JSON.parse(files.get(doc("yoga-courses.22.json"))!)).toEqual({
    course_desk: { done: 1, rounds: 0, at: 6000 },
  });
});

test("the pages are told when another account signs in", () => {
  setCurrentOwner(11);
  noteCourseDay(dayKey(desk, 1), 1000);
  expect(progressOf(desk).done).toBe(1);
  setCurrentOwner(22);
  // Read again for the new account, without a reset.
  expect(progressOf(desk).done).toBe(0);
});

test("an account let go takes its courses, with the copy, not another's", () => {
  setCurrentOwner(11);
  noteCourseDay(dayKey(desk, 1), 1000);
  setCurrentOwner(22);
  noteCourseDay(dayKey(sleep, 1), 2000);
  forgetPhoneDataOf(11);
  expect([...files.keys()].filter((uri) => uri.includes(".11."))).toEqual([]);
  expect(progressOf(sleep).done).toBe(1);
  setCurrentOwner(11);
  expect(progressOf(desk).done).toBe(0);
});
