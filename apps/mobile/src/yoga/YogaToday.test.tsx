import { act, fireEvent, render, screen } from "@testing-library/react-native";
import calendar from "@shaperoute/shared-types/fixtures/activity-calendar.json";
import mine from "@shaperoute/shared-types/fixtures/my-yoga-classes.json";

import { answers } from "../account/testing";
import { Doors } from "../sportmode/testing";
import { resetChoicesForTests } from "../stretch/stretchChoices";
import { noteCourseDay, resetCourseProgressForTests } from "./courseProgress";
import { composePractice, practiceByKey } from "./practices";
import { YogaToday } from "./YogaToday";

// «Today» of the Yoga mode (TASK-531 part B3, ADR-0426, the sketch the user
// approved on 2026-12-02): this week, the practice suggested, the last
// session.

// The practice's page has its own safe-area edges (TASK-540, O21).
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
}));

// The live classes (TASK-548 part B): off, unless a test switches them on.
let mockClassesOn = false;
jest.mock("./classes/classesOn", () => ({
  get YOGA_CLASSES_ON() {
    return mockClassesOn;
  },
}));

const { startCategorySession } = jest.requireMock<{ startCategorySession: jest.Mock }>(
  "../stretchSport/StretchSessionHost",
);

/** 2026-12-03 is a Thursday; the week began on Monday the 30th of November. */
const at = (hour: number) => new Date(2026, 11, 3, hour);

/** A month's calendar with these activities, each on its day. */
function month(
  name: string,
  ...activities: { sport: string; began: Date; minutes: number }[]
) {
  return {
    status: 200,
    body: {
      ...calendar,
      month: name,
      days: activities.map(({ sport, began, minutes }, n) => ({
        day: began.getDate(),
        activities: [
          {
            ...calendar.days[0].activities[0],
            id: `ab000000000002${String(n).padStart(2, "0")}`,
            activity: sport,
            started_at: began.toISOString(),
            duration_s: minutes * 60,
            tracked: false,
          },
        ],
      })),
    },
  };
}

async function show(now: Date, { signedIn = false, fetchFn = jest.fn() } = {}) {
  await render(
    <Doors signedIn={signedIn}>
      <YogaToday now={now} fetchFn={fetchFn as unknown as typeof fetch} />
    </Doors>,
  );
  await act(async () => {});
}

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

beforeEach(() => {
  resetChoicesForTests();
  resetCourseProgressForTests();
  startCategorySession.mockClear();
  mockClassesOn = false;
});

describe("«Today» of yoga", () => {
  it("signed out, suggests the practice of the hour and asks nothing", async () => {
    const fetchFn = jest.fn();
    await show(at(7), { fetchFn });
    expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
    expect(screen.getByText("Suggested")).toBeOnTheScreen();
    expect(screen.getByText("Morning")).toBeOnTheScreen();
    expect(screen.getByText("10 min · Gentle · 11 poses")).toBeOnTheScreen();
    expect(screen.queryByTestId("stretch-week")).toBeNull();
    expect(screen.queryByTestId("yoga-last")).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("suggests midday's and the evening's at their hours", async () => {
    await show(at(13));
    expect(screen.getByText("Midday")).toBeOnTheScreen();
    expect(screen.getByText("5 min · Moderate · 6 poses")).toBeOnTheScreen();
    await screen.unmount();
    await show(at(21));
    expect(screen.getByText("Evening")).toBeOnTheScreen();
  });

  it("«Start» starts the suggested session as yoga", async () => {
    await show(at(21));
    await press("yoga-suggested-start");
    const routine = composePractice(practiceByKey("yoga_evening")!);
    expect(startCategorySession).toHaveBeenCalledWith(
      "yoga_evening",
      8,
      routine.exercises,
      "yoga",
    );
  });

  it("opens the suggested practice's page from its words", async () => {
    await show(at(21));
    await press("yoga-suggested-see");
    expect(screen.getByTestId("yoga-practice-page")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Evening" })).toBeOnTheScreen();
  });

  it("shows no course before one is begun", async () => {
    await show(at(7));
    expect(screen.queryByTestId("yoga-your-course")).toBeNull();
  });

  it("shows the course moved last over the suggestion, and opens it (TASK-531 part C)", async () => {
    noteCourseDay("course_toes_d01", 1000);
    noteCourseDay("course_beginners_d01", 2000);
    noteCourseDay("course_beginners_d02", 3000);
    await show(at(7));
    const card = screen.getByTestId("yoga-your-course");
    expect(card.props.accessibilityLabel).toBe(
      "Your course: Yoga for beginners, Day 3 of 14",
    );
    await press("yoga-your-course");
    expect(screen.getByTestId("yoga-course-page")).toBeOnTheScreen();
    expect(screen.getByText("Start day 3")).toBeOnTheScreen();
    await press("yoga-course-start");
    expect(startCategorySession.mock.calls[0][0]).toBe("course_beginners_d03");
    expect(startCategorySession.mock.calls[0][3]).toBe("yoga");
  });

  it("signed in, shows the week of yoga and the last session", async () => {
    // The week began in November: both months are asked.
    const fetchFn = answers(
      month("2026-11", {
        sport: "yoga",
        began: new Date(2026, 10, 30, 7),
        minutes: 10,
      }),
      month(
        "2026-12",
        { sport: "stretching", began: new Date(2026, 11, 1, 7), minutes: 5 },
        { sport: "yoga", began: new Date(2026, 11, 2, 21), minutes: 8 },
      ),
    );
    await show(at(12), { signedIn: true, fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(String(fetchFn.mock.calls[0][0])).toContain("/me/activity-calendar?");
    expect(screen.getByText("2 sessions · 18 min")).toBeOnTheScreen();
    expect(screen.getByTestId("stretch-week-day-0-done")).toBeOnTheScreen();
    expect(screen.getByTestId("stretch-week-day-2-done")).toBeOnTheScreen();
    expect(screen.getByTestId("stretch-week-day-1")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Last session" })).toBeOnTheScreen();
    expect(screen.getByText("Yesterday · 8 min")).toBeOnTheScreen();
  });

  it("signed in without a session, shows an empty week and no last session", async () => {
    const fetchFn = answers(month("2026-11"), month("2026-12"));
    await show(at(12), { signedIn: true, fetchFn });
    expect(screen.getByText("0 sessions · 0 min")).toBeOnTheScreen();
    expect(screen.queryByTestId("yoga-last")).toBeNull();
  });
});

describe("«Today» of yoga with the live classes", () => {
  /** The calendar asked twice, the classes once, in whatever order. */
  function api(classes: unknown) {
    return jest.fn(async (url: string) =>
      url.includes("/me/yoga-classes")
        ? Response.json(classes)
        : Response.json(month(url.includes("2026-11") ? "2026-11" : "2026-12").body),
    );
  }

  it("on, shows «Your class» over the suggestion", async () => {
    mockClassesOn = true;
    const fetchFn = api(mine);
    await show(at(7), { signedIn: true, fetchFn });
    expect(fetchFn.mock.calls.map(([url]) => String(url))).toContain(
      "http://api/me/yoga-classes",
    );
    expect(screen.getByText("Your class")).toBeOnTheScreen();
    expect(screen.getByText("Morning flow")).toBeOnTheScreen();
    expect(screen.getByTestId("yoga-your-class-join")).toBeOnTheScreen();
  });

  it("off, asks for no class", async () => {
    const fetchFn = api(mine);
    await show(at(7), { signedIn: true, fetchFn });
    expect(fetchFn.mock.calls.map(([url]) => String(url))).not.toContain(
      "http://api/me/yoga-classes",
    );
    expect(screen.queryByTestId("yoga-your-class")).toBeNull();
  });
});
