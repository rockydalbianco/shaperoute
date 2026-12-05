import { act, fireEvent, render, screen } from "@testing-library/react-native";
import calendar from "@shaperoute/shared-types/fixtures/activity-calendar.json";

import { answers } from "../account/testing";
import { Doors } from "../sportmode/testing";
import { noteCourseDay, resetCourseProgressForTests } from "../yoga/courseProgress";
import { category, compose, defaultChoice } from "./compose";
import { resetChoicesForTests } from "./stretchChoices";
import { ENTER_GAP_MS, ENTER_MS } from "./StretchHome";
import { StretchToday } from "./StretchToday";

// «Today» of the Stretching mode (TASK-526 part B, ADR-0421; the user's
// choices of 2026-11-29 and 2026-12-05): the week, «Your course», the
// routine of the moment, «My routines», the last session.

// The pages have their own safe-area edges (TASK-540, O21).
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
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
      <StretchToday now={now} fetchFn={fetchFn as unknown as typeof fetch} />
    </Doors>,
  );
  await act(() => jest.advanceTimersByTimeAsync(ENTER_MS + 6 * ENTER_GAP_MS));
}

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  resetChoicesForTests();
  resetCourseProgressForTests();
  startCategorySession.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
});

describe("«Today» of the Stretching mode", () => {
  it("signed out, has the title and the routine of the hour, and asks nothing", async () => {
    const fetchFn = jest.fn();
    await show(at(7), { fetchFn });
    expect(screen.getByText("Stretching")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Morning" })).toBeOnTheScreen();
    // The page title says «Today»: the card does not say it again.
    expect(screen.queryByRole("header", { name: "TODAY" })).toBeNull();
    expect(screen.queryByTestId("stretch-week")).toBeNull();
    expect(screen.queryByTestId("stretch-last")).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("has none of the groups and courses: they are on «Routines»", async () => {
    await show(at(7));
    expect(screen.queryByTestId("stretch-shortcuts")).toBeNull();
    expect(screen.queryByTestId("stretch-tile-neck")).toBeNull();
    expect(screen.queryByTestId("stretch-courses")).toBeNull();
    expect(screen.queryByText("Stop if it hurts.")).toBeNull();
  });

  it("«Start» starts the routine of the hour as stretching", async () => {
    await show(at(7));
    await press("stretch-today-start");
    const morning = category("morning");
    const routine = compose(morning, defaultChoice(morning));
    expect(startCategorySession).toHaveBeenCalledWith("morning", 5, routine.exercises);
  });

  it("shows no course before one is begun", async () => {
    await show(at(7));
    expect(screen.queryByTestId("stretch-your-course")).toBeNull();
  });

  it("shows only a stretching course in progress, and opens it", async () => {
    // A yoga course moved last is not one of stretching's four.
    noteCourseDay("course_desk_d01", 1000);
    noteCourseDay("course_beginners_d01", 2000);
    await show(at(7));
    const card = screen.getByTestId("stretch-your-course");
    expect(card.props.accessibilityLabel).toMatch(/^Your course: .+, Day 2 of \d+$/);
    await press("stretch-your-course");
    expect(screen.getByTestId("yoga-course-page")).toBeOnTheScreen();
    await press("yoga-course-start");
    expect(startCategorySession.mock.calls[0][0]).toBe("course_desk_d02");
    // Saved as stretching: no activity of its own.
    expect(startCategorySession.mock.calls[0][3]).toBeUndefined();
  });

  it("signed in, shows the week of stretching and the last session", async () => {
    // The week began in November: both months are asked.
    const fetchFn = answers(
      month("2026-11", {
        sport: "stretching",
        began: new Date(2026, 10, 30, 7),
        minutes: 10,
      }),
      month(
        "2026-12",
        { sport: "yoga", began: new Date(2026, 11, 1, 7), minutes: 20 },
        { sport: "stretching", began: new Date(2026, 11, 2, 21), minutes: 5 },
      ),
    );
    await show(at(12), { signedIn: true, fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(screen.getByText("2 sessions · 15 min")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Last session" })).toBeOnTheScreen();
    expect(screen.getByText("Yesterday · 5 min")).toBeOnTheScreen();
  });

  it("signed in without a session, shows an empty week and no last session", async () => {
    const fetchFn = answers(month("2026-11"), month("2026-12"));
    await show(at(12), { signedIn: true, fetchFn });
    expect(screen.getByText("0 sessions · 0 min")).toBeOnTheScreen();
    expect(screen.queryByTestId("stretch-last")).toBeNull();
  });
});
