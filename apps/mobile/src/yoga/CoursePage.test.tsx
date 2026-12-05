import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { CoursePage } from "./CoursePage";
import {
  noteCourseDay,
  progressOf,
  resetCourseProgressForTests,
} from "./courseProgress";
import { composeDay, courseByKey, dayKey } from "./courses";

// A yoga course's page (TASK-531 part C, ADR-0426): how far it has gone, a
// circle for each day, and the day chosen with «Start day N».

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

const close = jest.fn();
const beginners = courseByKey("course_beginners")!;
const desk = courseByKey("course_desk")!;

async function open(key: string, activity?: "yoga") {
  await render(<CoursePage courseKey={key} activity={activity} onClose={close} />);
}

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

function doDays(key: string, days: number) {
  const course = courseByKey(key)!;
  for (let day = 1; day <= days; day += 1) {
    noteCourseDay(dayKey(course, day), day);
  }
}

beforeEach(() => {
  jest.useFakeTimers();
  files.clear();
  resetCourseProgressForTests();
  startCategorySession.mockClear();
  close.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
});

describe("a course's page", () => {
  it("opens a course never begun on day 1, with its words", async () => {
    await open("course_beginners");
    expect(screen.getByText("Course")).toBeOnTheScreen();
    expect(
      screen.getByRole("header", { name: "Yoga for beginners" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("14 days · 10 min a day · Gentle")).toBeOnTheScreen();
    expect(
      screen.getByText("The basic poses, one small step a day. No experience needed."),
    ).toBeOnTheScreen();
    expect(screen.getByText("0 of 14 days")).toBeOnTheScreen();
    expect(screen.getByText("A missed day resets nothing")).toBeOnTheScreen();
    expect(screen.getByTestId("yoga-course-day-title")).toHaveTextContent(
      "Day 1 · Breath and ground",
    );
    expect(screen.getAllByTestId(/^yoga-course-row-\d+$/)).toHaveLength(
      composeDay(beginners, 1).exercises.length,
    );
    expect(screen.getByText("Start day 1")).toBeOnTheScreen();
    expect(screen.getByText("Stop if it hurts.")).toBeOnTheScreen();
    expect(screen.queryByText(/not medical advice/)).toBeNull();
    expect(screen.queryByTestId("yoga-course-done")).toBeNull();
  });

  it("draws a circle for each day: done, open, not open yet", async () => {
    doDays("course_beginners", 3);
    await open("course_beginners");
    expect(screen.getAllByTestId(/^yoga-course-day-\d+$/)).toHaveLength(14);
    expect(screen.getByTestId("yoga-course-day-2").props.accessibilityLabel).toBe(
      "Day 2, Done",
    );
    expect(screen.getByTestId("yoga-course-day-4").props.accessibilityLabel).toBe(
      "Day 4, Today",
    );
    expect(screen.getByTestId("yoga-course-day-5").props.accessibilityLabel).toBe(
      "Day 5, Opens after the day before",
    );
    expect(
      screen.getByTestId("yoga-course-day-5").props.accessibilityState,
    ).toMatchObject({
      disabled: true,
    });
    expect(screen.getByText("3 of 14 days")).toBeOnTheScreen();
    expect(screen.getByTestId("yoga-course-day-title")).toHaveTextContent(
      "Day 4 · Standing strong",
    );
  });

  it("starts the open day under its routine, saved as the mode says, and closes", async () => {
    doDays("course_beginners", 3);
    await open("course_beginners", "yoga");
    await press("yoga-course-start");
    const session = composeDay(beginners, 4);
    expect(startCategorySession).toHaveBeenCalledWith(
      "course_beginners_d04",
      10,
      session.exercises,
      "yoga",
    );
    expect(close).toHaveBeenCalled();
  });

  it("starts a day of the stretching home as stretching, saying nothing", async () => {
    await open("course_desk");
    await press("yoga-course-start");
    expect(startCategorySession).toHaveBeenCalledWith(
      "course_desk_d01",
      5,
      composeDay(desk, 1).exercises,
      undefined,
    );
  });

  it("lets a day done be chosen and done again, but not a day not open", async () => {
    doDays("course_beginners", 3);
    await open("course_beginners");
    await press("yoga-course-day-6");
    expect(screen.getByText("Start day 4")).toBeOnTheScreen();
    await press("yoga-course-day-2");
    expect(screen.getByTestId("yoga-course-day-title")).toHaveTextContent(
      "Day 2 · Breath and ground",
    );
    await press("yoga-course-start");
    expect(startCategorySession.mock.calls[0][0]).toBe("course_beginners_d02");
    expect(progressOf(beginners).done).toBe(3);
  });

  it("says a finished course is done and starts it again", async () => {
    doDays("course_desk", 10);
    await open("course_desk");
    expect(screen.getByText("Course done")).toBeOnTheScreen();
    expect(screen.getByText("10 of 10 days")).toBeOnTheScreen();
    expect(screen.getByText("Start day 10")).toBeOnTheScreen();
    await press("yoga-course-again");
    expect(screen.queryByTestId("yoga-course-done")).toBeNull();
    expect(screen.getByText("0 of 10 days")).toBeOnTheScreen();
    expect(screen.getByText("Start day 1")).toBeOnTheScreen();
    expect(progressOf(desk).rounds).toBe(1);
  });

  it("says the back course is not medical advice", async () => {
    await open("course_back");
    expect(
      screen.getByText("This is not medical advice. If your back hurts, see a doctor."),
    ).toBeOnTheScreen();
  });

  it("lists a sun salutation's poses once each and starts its day", async () => {
    doDays("course_sun", 2);
    await open("course_sun", "yoga");
    expect(screen.getByTestId("yoga-course-day-title")).toHaveTextContent(
      "Day 3 · Slow salutation",
    );
    expect(screen.getByText("10 min")).toBeOnTheScreen();
    expect(
      screen
        .getAllByTestId(/^yoga-course-row-\d+$/)
        .map((row) => row.props.accessibilityLabel),
    ).toEqual([
      "1. Mountain",
      "2. Forward fold",
      "3. Low lunge",
      "4. Plank",
      "5. Cobra",
      "6. Downward dog",
    ]);
    await press("yoga-course-start");
    const sun = courseByKey("course_sun")!;
    expect(startCategorySession).toHaveBeenCalledWith(
      "course_sun_d03",
      10,
      composeDay(sun, 3).exercises,
      "yoga",
    );
  });

  it("opens nothing for no course", async () => {
    await open("yoga_strength");
    expect(screen.queryByTestId("yoga-course-page")).toBeNull();
  });

  it("closes with ✕", async () => {
    await open("course_toes");
    await press("yoga-course-close");
    expect(close).toHaveBeenCalled();
    expect(startCategorySession).not.toHaveBeenCalled();
  });
});
