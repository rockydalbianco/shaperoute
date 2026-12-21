import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { noteCourseDay, resetCourseProgressForTests } from "./courseProgress";
import { stretchingCourses } from "./courses";
import { CoursesPage } from "./CoursesPage";

// «Courses» (TASK-531 part C, ADR-0426): the courses in progress, then all
// of them, «Sun salutation» open since the flows (part D).

// The stretching pages have their own safe-area edges (TASK-540, O21).
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
}));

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
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { startCategorySession } = jest.requireMock<{ startCategorySession: jest.Mock }>(
  "../stretchSport/StretchSessionHost",
);
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  files.clear();
  resetCourseProgressForTests();
  startCategorySession.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
});

describe("«Courses»", () => {
  it("lists the seventeen courses with their days and minutes, none in progress", async () => {
    await render(<CoursesPage activity="yoga" />);
    expect(screen.queryByTestId("yoga-courses-begun")).toBeNull();
    expect(screen.getByText("All courses")).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^yoga-course-course_[a-z]+$/)).toHaveLength(17);
    expect(screen.getByText("Touch your toes")).toBeOnTheScreen();
    expect(screen.getByText("30 days · 5 min")).toBeOnTheScreen();
    expect(screen.getByText("Front splits")).toBeOnTheScreen();
    expect(screen.getByText("30-day journey")).toBeOnTheScreen();
    expect(screen.getByText("30 days · 10–20 min")).toBeOnTheScreen();
  });

  it("opens «Sun salutation» like the others, «Soon» no more", async () => {
    await render(<CoursesPage activity="yoga" />);
    const sun = screen.getByTestId("yoga-course-course_sun");
    expect(sun.props.accessibilityLabel).toBe("Sun salutation, 7 days · 5–10 min");
    expect(screen.queryByText("Soon")).toBeNull();
    await act(async () => {
      fireEvent.press(sun);
    });
    expect(screen.getByTestId("yoga-course-page")).toBeOnTheScreen();
    expect(screen.getByTestId("yoga-course-day-title")).toHaveTextContent(
      "Day 1 · Piece by piece",
    );
  });

  it("puts the courses begun first, the one moved last first, with their day", async () => {
    noteCourseDay("course_toes_d01", 1000);
    noteCourseDay("course_sleep_d01", 2000);
    noteCourseDay("course_sleep_d02", 3000);
    await render(<CoursesPage activity="yoga" />);
    const begun = screen.getAllByTestId(/^yoga-course-begun-/);
    expect(begun.map((one) => one.props.accessibilityLabel)).toEqual([
      "Better sleep, Day 3 of 7",
      "Touch your toes, Day 2 of 30",
    ]);
  });

  it("opens a course's page, whose «Start» saves as the mode says", async () => {
    await render(<CoursesPage activity="yoga" />);
    await press("yoga-course-course_hips");
    expect(screen.getByTestId("yoga-course-page")).toBeOnTheScreen();
    await press("yoga-course-start");
    expect(startCategorySession.mock.calls[0][0]).toBe("course_hips_d01");
    expect(startCategorySession.mock.calls[0][3]).toBe("yoga");
    expect(screen.queryByTestId("yoga-course-page")).toBeNull();
  });

  it("lists only the courses it is given, for the stretching home", async () => {
    noteCourseDay("course_beginners_d01", 1000);
    await render(<CoursesPage courses={stretchingCourses()} />);
    expect(screen.getAllByTestId(/^yoga-course-course_[a-z]+$/)).toHaveLength(4);
    expect(screen.getByText("4")).toBeOnTheScreen();
    expect(screen.queryByTestId("yoga-courses-begun")).toBeNull();
  });
});
